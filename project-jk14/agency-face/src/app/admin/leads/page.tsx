import Link from "next/link";
import { getPool } from "@/lib/db";

export const dynamic = "force-dynamic";

type LeadRow = {
  id: string;
  phone_e164: string;
  full_name: string | null;
  source: string;
  status: string;
  created_at: string;
  client_name: string;
  client_id: string;
};

export default async function AdminLeadsPage({
  searchParams
}: {
  searchParams: Promise<{ client_id?: string }>;
}) {
  const { client_id } = await searchParams;
  const pool = getPool();

  const q = client_id
    ? `select l.id, l.phone_e164, l.full_name, l.source, l.status::text, l.created_at, c.name as client_name, l.client_id
         from leads l
         join clients c on c.id = l.client_id
        where l.client_id = $1
        order by l.created_at desc
        limit 500`
    : `select l.id, l.phone_e164, l.full_name, l.source, l.status::text, l.created_at, c.name as client_name, l.client_id
         from leads l
         join clients c on c.id = l.client_id
        order by l.created_at desc
        limit 500`;

  const { rows } = await pool.query<LeadRow>(q, client_id ? [client_id] : []);

  const { rows: clients } = await pool.query<{ id: string; name: string }>(
    `select id, name from clients order by name`
  );

  return (
    <main>
      <h1 style={{ marginTop: 0 }}>All leads</h1>
      <p style={{ opacity: 0.85 }}>
        {client_id ? "Filtered to one client." : "Every lead in the system."}{" "}
        <Link href="/admin/leads" style={{ color: "#a8c4ff" }}>
          Clear filter
        </Link>
      </p>

      <form method="get" style={{ marginTop: 16, display: "flex", gap: 8, alignItems: "center" }}>
        <label style={{ fontSize: 14, opacity: 0.9 }}>Client</label>
        <select
          name="client_id"
          defaultValue={client_id ?? ""}
          style={{
            minWidth: 240,
            padding: "8px 10px",
            borderRadius: 8,
            border: "1px solid rgba(232,238,252,0.2)",
            background: "rgba(0,0,0,0.35)",
            color: "#e8eefc"
          }}
        >
          <option value="">All clients</option>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <button
          type="submit"
          style={{
            padding: "8px 14px",
            borderRadius: 8,
            border: "none",
            background: "#3d6fd9",
            color: "#fff",
            cursor: "pointer",
            fontWeight: 600
          }}
        >
          Apply
        </button>
      </form>

      <div
        style={{
          marginTop: 20,
          overflow: "auto",
          borderRadius: 12,
          border: "1px solid rgba(232,238,252,0.12)"
        }}
      >
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ background: "rgba(255,255,255,0.04)", textAlign: "left" }}>
              {["Client", "Name", "Phone", "Source", "Status", "Created"].map((h) => (
                <th key={h} style={{ padding: 12, fontSize: 12, fontWeight: 600 }}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((l) => (
              <tr key={l.id} style={{ borderTop: "1px solid rgba(232,238,252,0.08)" }}>
                <td style={{ padding: 12 }}>{l.client_name}</td>
                <td style={{ padding: 12, fontWeight: 600 }}>{l.full_name ?? "—"}</td>
                <td style={{ padding: 12, opacity: 0.9 }}>{l.phone_e164}</td>
                <td style={{ padding: 12, opacity: 0.9 }}>{l.source}</td>
                <td style={{ padding: 12 }}>
                  <span
                    style={{
                      padding: "4px 10px",
                      borderRadius: 999,
                      fontSize: 12,
                      border: "1px solid rgba(232,238,252,0.16)",
                      background: "rgba(255,255,255,0.03)"
                    }}
                  >
                    {l.status}
                  </span>
                </td>
                <td style={{ padding: 12, fontSize: 12, opacity: 0.8 }}>
                  {new Date(l.created_at).toLocaleString()}
                </td>
              </tr>
            ))}
            {rows.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ padding: 24, opacity: 0.75 }}>
                  No leads yet for this filter.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </main>
  );
}
