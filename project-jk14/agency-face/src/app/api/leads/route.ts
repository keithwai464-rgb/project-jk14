import { NextResponse } from "next/server";
import { getPool } from "@/lib/db";
import { getSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const session = await getSession();
  if (!session.userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(req.url);
  const filterClientId = url.searchParams.get("client_id");

  const pool = getPool();

  if (session.role === "client") {
    const cid = session.clientId;
    if (!cid) return NextResponse.json({ error: "No tenant" }, { status: 403 });
    const { rows } = await pool.query(
      `select id, phone_e164, full_name, source, status::text, created_at, client_id
         from leads
        where client_id = $1
        order by created_at desc
        limit 200`,
      [cid]
    );
    return NextResponse.json(rows);
  }

  if (session.role === "admin") {
    if (filterClientId) {
      const { rows } = await pool.query(
        `select id, phone_e164, full_name, source, status::text, created_at, client_id
           from leads
          where client_id = $1
          order by created_at desc
          limit 500`,
        [filterClientId]
      );
      return NextResponse.json(rows);
    }
    const { rows } = await pool.query(
      `select id, phone_e164, full_name, source, status::text, created_at, client_id
         from leads
        order by created_at desc
        limit 500`
    );
    return NextResponse.json(rows);
  }

  return NextResponse.json({ error: "Forbidden" }, { status: 403 });
}
