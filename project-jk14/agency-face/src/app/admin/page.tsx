import { getPool } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function AdminHomePage() {
  const pool = getPool();
  const [clients, users, leads] = await Promise.all([
    pool.query<{ c: string }>(`select count(*)::text as c from clients`),
    pool.query<{ c: string }>(`select count(*)::text as c from users`),
    pool.query<{ c: string }>(`select count(*)::text as c from leads`)
  ]);

  const card = (label: string, value: string) => (
    <div
      key={label}
      style={{
        padding: 20,
        borderRadius: 12,
        border: "1px solid rgba(232,238,252,0.12)",
        background: "rgba(255,255,255,0.03)",
        minWidth: 140
      }}
    >
      <div style={{ fontSize: 12, opacity: 0.75 }}>{label}</div>
      <div style={{ fontSize: 28, fontWeight: 700, marginTop: 6 }}>{value}</div>
    </div>
  );

  return (
    <main>
      <h1 style={{ marginTop: 0 }}>Overview</h1>
      <p style={{ opacity: 0.85, maxWidth: 640 }}>
        Manage tenants (clients), users, and every lead across the platform. Use{" "}
        <strong>Clients → Login as client</strong> to open the renter dashboard in their tenant context.
      </p>
      <div style={{ display: "flex", gap: 16, marginTop: 24, flexWrap: "wrap" }}>
        {card("Clients", clients.rows[0]?.c ?? "0")}
        {card("Users", users.rows[0]?.c ?? "0")}
        {card("Leads", leads.rows[0]?.c ?? "0")}
      </div>
    </main>
  );
}
