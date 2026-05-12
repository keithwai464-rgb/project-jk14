import { getPool } from "@/lib/db";
import { requireClientDashboardAccess } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

type Lead = {
  id: string;
  phone_e164: string;
  full_name: string | null;
  source: string;
  status: string;
  created_at: string;
};

export default async function ClientDashboardPage() {
  const { effectiveClientId } = await requireClientDashboardAccess();
  const { rows: leads } = await getPool().query<Lead>(
    `select id, phone_e164, full_name, source, status::text, created_at
       from leads
      where client_id = $1
      order by created_at desc
      limit 200`,
    [effectiveClientId]
  );

  return (
    <main style={{ maxWidth: 1100, margin: "0 auto", padding: 24 }}>
      <header style={{ display: "flex", justifyContent: "space-between", gap: 16 }}>
        <div>
          <div style={{ fontSize: 12, opacity: 0.8 }}>Your leads</div>
          <h1 style={{ margin: "6px 0 0", letterSpacing: -0.5 }}>Dashboard</h1>
          <div style={{ marginTop: 6, opacity: 0.85, fontSize: 14 }}>
            Only leads for your business appear here.
          </div>
        </div>
        <div
          style={{
            padding: 12,
            border: "1px solid rgba(232,238,252,0.15)",
            borderRadius: 12,
            background: "rgba(255,255,255,0.03)",
            height: "fit-content"
          }}
        >
          <div style={{ fontSize: 12, opacity: 0.8 }}>Leads</div>
          <div style={{ fontSize: 28, fontWeight: 700 }}>{leads.length}</div>
        </div>
      </header>

      <section style={{ marginTop: 18 }}>
        <div
          style={{
            overflow: "hidden",
            borderRadius: 14,
            border: "1px solid rgba(232,238,252,0.12)"
          }}
        >
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: "rgba(255,255,255,0.04)", textAlign: "left" }}>
                {["Name", "Phone", "Source", "Status", "Created"].map((h) => (
                  <th
                    key={h}
                    style={{
                      padding: "12px 14px",
                      fontSize: 12,
                      opacity: 0.9,
                      fontWeight: 600
                    }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {leads.map((l) => (
                <tr key={l.id} style={{ borderTop: "1px solid rgba(232,238,252,0.08)" }}>
                  <td style={{ padding: "12px 14px", fontWeight: 600 }}>{l.full_name ?? "—"}</td>
                  <td style={{ padding: "12px 14px", opacity: 0.9 }}>{l.phone_e164}</td>
                  <td style={{ padding: "12px 14px", opacity: 0.9 }}>{l.source}</td>
                  <td style={{ padding: "12px 14px" }}>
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
                  <td style={{ padding: "12px 14px", opacity: 0.8, fontSize: 12 }}>
                    {new Date(l.created_at).toLocaleString()}
                  </td>
                </tr>
              ))}
              {leads.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ padding: 20, opacity: 0.75 }}>
                    No leads yet for your account.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
