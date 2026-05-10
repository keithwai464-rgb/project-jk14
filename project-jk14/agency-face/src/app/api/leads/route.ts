import { NextResponse } from "next/server";
import { getPool } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const { rows } = await getPool().query(
    `select id, phone_e164, full_name, source, status, created_at
     from leads
     order by created_at desc
     limit 100`
  );
  return NextResponse.json(rows);
}

