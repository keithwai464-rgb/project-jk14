import { NextResponse } from "next/server";
import { getPool } from "@/lib/db";

export const dynamic = "force-dynamic";

type Params = { id: string };

export async function POST(req: Request, ctx: { params: Promise<Params> }) {
  const { id } = await ctx.params;
  const body = (await req.json()) as {
    status: "vetted_passed" | "vetted_failed";
    license_verified?: boolean;
    pickup_datetime?: string;
    return_datetime?: string;
    car_class?: string;
    budget_kes?: number;
    vetting_summary?: unknown;
  };

  const { rows } = await getPool().query(
    `update leads
      set status = $1,
          license_verified = coalesce($2, license_verified),
          pickup_datetime = coalesce($3::timestamptz, pickup_datetime),
          return_datetime = coalesce($4::timestamptz, return_datetime),
          car_class = coalesce($5, car_class),
          budget_kes = coalesce($6, budget_kes),
          vetting_summary = coalesce($7::jsonb, vetting_summary),
          vetted_at = now()
      where id = $8
      returning *`,
    [
      body.status,
      body.license_verified ?? null,
      body.pickup_datetime ?? null,
      body.return_datetime ?? null,
      body.car_class ?? null,
      body.budget_kes ?? null,
      body.vetting_summary ? JSON.stringify(body.vetting_summary) : null,
      id
    ]
  );

  const updated = rows[0];
  if (!updated) return NextResponse.json({ error: "Lead not found" }, { status: 404 });

  await getPool().query(`insert into lead_events (lead_id, type, payload) values ($1,$2,$3::jsonb)`, [
    id,
    "VettingResultSet",
    JSON.stringify({ status: body.status })
  ]);

  return NextResponse.json(updated);
}

