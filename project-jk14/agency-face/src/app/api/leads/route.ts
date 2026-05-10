import { NextResponse } from "next/server";
import { pool } from "@/lib/db";

export async function GET() {
  const { rows } = await pool.query(
    `select id, phone_e164, full_name, source, status, created_at
     from leads
     order by created_at desc
     limit 100`
  );
  return NextResponse.json(rows);
}

