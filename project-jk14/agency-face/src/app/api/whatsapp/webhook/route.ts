import { NextResponse } from "next/server";
import { getPool } from "@/lib/db";
import { nextVetting, type VettingState } from "@/lib/vetting";
import { notifyOwnerStub } from "@/lib/notifyOwner";

export const dynamic = "force-dynamic";

// POST JSON: { client_id, from, text, conversation_id?, owner_phone_e164? }

type Inbound = {
  client_id: string;
  from: string;
  text: string;
  conversation_id?: string;
  owner_phone_e164?: string;
};

function coalesceConversationId(inb: Inbound) {
  return inb.conversation_id ?? `wa:${inb.from}`;
}

export async function POST(req: Request) {
  const body = (await req.json()) as Inbound;
  if (!body?.client_id || !body?.from || !body?.text) {
    return NextResponse.json(
      { error: "client_id, from, and text are required" },
      { status: 400 }
    );
  }

  const { rows: cRows } = await getPool().query(`select id from clients where id = $1`, [body.client_id]);
  if (!cRows[0]) {
    return NextResponse.json({ error: "Unknown client_id" }, { status: 404 });
  }

  const conversationId = coalesceConversationId(body);
  const phone = body.from.trim();

  const db = await getPool().connect();
  try {
    await db.query("begin");

    const leadRes = await db.query(
      `select *
         from leads
        where phone_e164 = $1 and client_id = $2
        order by created_at desc
        limit 1`,
      [phone, body.client_id]
    );

    let lead = leadRes.rows[0] as Record<string, unknown> | undefined;
    if (!lead) {
      const created = await db.query(
        `insert into leads (
           client_id, source, trigger, phone_e164, status, conversation_id, owner_phone_e164, vetting_summary
         )
         values ($1,$2,$3,$4,$5,$6,$7,$8::jsonb)
         returning *`,
        [
          body.client_id,
          "whatsapp",
          "inbound_message",
          phone,
          "vetting_started",
          conversationId,
          body.owner_phone_e164 ?? process.env.DEFAULT_OWNER_PHONE_E164 ?? null,
          JSON.stringify({ state: { stage: "start" } satisfies VettingState })
        ]
      );
      lead = created.rows[0] as Record<string, unknown>;
      await db.query(`insert into lead_events (lead_id, type, payload) values ($1,$2,$3::jsonb)`, [
        lead.id,
        "LeadCreated",
        JSON.stringify({ source: "whatsapp", trigger: "inbound_message", client_id: body.client_id })
      ]);
    }

    const currentState = ((lead.vetting_summary as { state?: VettingState } | null)?.state ??
      null) as VettingState | null;
    const patch = nextVetting(currentState, body.text);

    const nextSummary = {
      ...((lead.vetting_summary as object) ?? {}),
      state: patch.state
    };

    const updatedRes = await db.query(
      `update leads
          set conversation_id = $1,
              owner_phone_e164 = coalesce($2, owner_phone_e164),
              full_name = coalesce($3, full_name),
              pickup_datetime = coalesce($4::timestamptz, pickup_datetime),
              return_datetime = coalesce($5::timestamptz, return_datetime),
              car_class = coalesce($6, car_class),
              budget_kes = coalesce($7, budget_kes),
              license_verified = coalesce($8, license_verified),
              status = coalesce($9::lead_status, status),
              vetting_summary = $10::jsonb,
              vetted_at = case when $9 in ('vetted_passed','vetted_failed') then now() else vetted_at end
        where id = $11
        returning *`,
      [
        conversationId,
        body.owner_phone_e164 ?? null,
        patch.full_name ?? null,
        patch.pickup_datetime ?? null,
        patch.return_datetime ?? null,
        patch.car_class ?? null,
        patch.budget_kes ?? null,
        patch.license_verified ?? null,
        patch.status ?? null,
        JSON.stringify(nextSummary),
        lead.id
      ]
    );
    const updated = updatedRes.rows[0] as Record<string, unknown>;

    await db.query(`insert into lead_events (lead_id, type, payload) values ($1,$2,$3::jsonb)`, [
      lead.id,
      "WhatsAppMessageIn",
      JSON.stringify({ from: phone, text: body.text, conversation_id: conversationId })
    ]);

    if (patch.status === "vetted_passed") {
      const ownerPhone =
        (updated.owner_phone_e164 as string | null) ??
        process.env.DEFAULT_OWNER_PHONE_E164 ??
        null;
      if (ownerPhone) {
        const msg =
          `New vetted lead: ${(updated.full_name as string | null) ?? "—"} (${updated.phone_e164}). ` +
          `Pickup: ${(updated.pickup_datetime as string | null) ?? "—"}, Return: ${(updated.return_datetime as string | null) ?? "—"}, ` +
          `Car: ${(updated.car_class as string | null) ?? "—"}, Budget: ${(updated.budget_kes as number | null) ?? "—"} KES.`;

        await notifyOwnerStub({ leadId: lead.id as string, ownerPhoneE164: ownerPhone, message: msg });

        const notified = await db.query(`update leads set status = 'owner_notified' where id = $1 returning *`, [
          lead.id
        ]);
        lead = notified.rows[0] as Record<string, unknown>;
      }
    }

    await db.query("commit");
    return NextResponse.json({
      reply: patch.reply,
      lead_id: lead.id,
      conversation_id: conversationId,
      client_id: body.client_id
    });
  } catch (e: unknown) {
    await db.query("rollback");
    const msg = e instanceof Error ? e.message : "unknown error";
    return NextResponse.json({ error: msg }, { status: 500 });
  } finally {
    db.release();
  }
}
