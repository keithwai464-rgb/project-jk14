import { NextResponse } from "next/server";
import { getPool } from "@/lib/db";
import { nextVetting, type VettingState } from "@/lib/vetting";
import { notifyOwnerStub } from "@/lib/notifyOwner";

export const dynamic = "force-dynamic";

// Minimal WhatsApp-style webhook.
// POST JSON: { from: "+2547...", text: "message", conversation_id?: "abc", owner_phone_e164?: "+2547..." }
// Response JSON: { reply: "..." , lead_id: "..." }

type Inbound = {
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
  if (!body?.from || !body?.text) {
    return NextResponse.json({ error: "from and text are required" }, { status: 400 });
  }

  const conversationId = coalesceConversationId(body);
  const phone = body.from.trim();

  const client = await getPool().connect();
  try {
    await client.query("begin");

    const leadRes = await client.query(
      `select *
         from leads
        where phone_e164 = $1
        order by created_at desc
        limit 1`,
      [phone]
    );

    let lead = leadRes.rows[0] as any | undefined;
    if (!lead) {
      const created = await client.query(
        `insert into leads (source, trigger, phone_e164, status, conversation_id, owner_phone_e164, vetting_summary)
         values ($1,$2,$3,$4,$5,$6,$7::jsonb)
         returning *`,
        [
          "whatsapp",
          "inbound_message",
          phone,
          "vetting_started",
          conversationId,
          body.owner_phone_e164 ?? process.env.DEFAULT_OWNER_PHONE_E164 ?? null,
          JSON.stringify({ state: { stage: "start" } satisfies VettingState })
        ]
      );
      lead = created.rows[0];
      await client.query(`insert into lead_events (lead_id, type, payload) values ($1,$2,$3::jsonb)`, [
        lead.id,
        "LeadCreated",
        JSON.stringify({ source: "whatsapp", trigger: "inbound_message" })
      ]);
    }

    const currentState = (lead.vetting_summary?.state ?? null) as VettingState | null;
    const patch = nextVetting(currentState, body.text);

    const nextSummary = {
      ...(lead.vetting_summary ?? {}),
      state: patch.state
    };

    const updatedRes = await client.query(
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
    const updated = updatedRes.rows[0];

    await client.query(`insert into lead_events (lead_id, type, payload) values ($1,$2,$3::jsonb)`, [
      lead.id,
      "WhatsAppMessageIn",
      JSON.stringify({ from: phone, text: body.text, conversation_id: conversationId })
    ]);

    if (patch.status === "vetted_passed") {
      const ownerPhone =
        updated.owner_phone_e164 ?? process.env.DEFAULT_OWNER_PHONE_E164 ?? null;
      if (ownerPhone) {
        const msg =
          `New vetted lead: ${updated.full_name ?? "—"} (${updated.phone_e164}). ` +
          `Pickup: ${updated.pickup_datetime ?? "—"}, Return: ${updated.return_datetime ?? "—"}, ` +
          `Car: ${updated.car_class ?? "—"}, Budget: ${updated.budget_kes ?? "—"} KES.`;

        // Persist + log notification stub
        await notifyOwnerStub({ leadId: lead.id, ownerPhoneE164: ownerPhone, message: msg });

        const notified = await client.query(
          `update leads set status = 'owner_notified' where id = $1 returning *`,
          [lead.id]
        );
        lead = notified.rows[0];
      }
    }

    await client.query("commit");
    return NextResponse.json({ reply: patch.reply, lead_id: lead.id, conversation_id: conversationId });
  } catch (e: any) {
    await client.query("rollback");
    return NextResponse.json({ error: e?.message ?? "unknown error" }, { status: 500 });
  } finally {
    client.release();
  }
}

