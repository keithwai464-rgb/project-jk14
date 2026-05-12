import Link from "next/link";
import { getPool } from "@/lib/db";
import { createClientAction, startImpersonate, updateClientAction } from "../actions";

export const dynamic = "force-dynamic";

type Client = { id: string; name: string; created_at: string };

export default async function AdminClientsPage() {
  const { rows } = await getPool().query<Client>(
    `select id, name, created_at from clients order by created_at desc`
  );

  return (
    <main>
      <h1 style={{ marginTop: 0 }}>Clients</h1>
      <p style={{ opacity: 0.85 }}>Each client is one car-rental business (tenant). Leads are always scoped to a client.</p>

      <section style={{ marginTop: 24, marginBottom: 32 }}>
        <h2 style={{ fontSize: 16 }}>New client</h2>
        <form action={createClientAction} style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
          <input
            name="name"
            placeholder="Business name"
            required
            style={{
              flex: 1,
              minWidth: 220,
              padding: "10px 12px",
              borderRadius: 8,
              border: "1px solid rgba(232,238,252,0.2)",
              background: "rgba(0,0,0,0.35)",
              color: "#e8eefc"
            }}
          />
          <button
            type="submit"
            style={{
              padding: "10px 16px",
              borderRadius: 8,
              border: "none",
              background: "#3d6fd9",
              color: "#fff",
              cursor: "pointer",
              fontWeight: 600
            }}
          >
            Create
          </button>
        </form>
      </section>

      <div style={{ overflow: "auto", borderRadius: 12, border: "1px solid rgba(232,238,252,0.12)" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ background: "rgba(255,255,255,0.04)", textAlign: "left" }}>
              <th style={{ padding: 12 }}>Name</th>
              <th style={{ padding: 12 }}>ID</th>
              <th style={{ padding: 12 }}>Created</th>
              <th style={{ padding: 12 }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.id} style={{ borderTop: "1px solid rgba(232,238,252,0.08)" }}>
                <td style={{ padding: 12, verticalAlign: "top" }}>
                  <form action={updateClientAction} style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <input type="hidden" name="id" value={c.id} />
                    <input
                      name="name"
                      defaultValue={c.name}
                      style={{
                        padding: "8px 10px",
                        borderRadius: 8,
                        border: "1px solid rgba(232,238,252,0.2)",
                        background: "rgba(0,0,0,0.35)",
                        color: "#e8eefc",
                        minWidth: 200
                      }}
                    />
                    <button
                      type="submit"
                      style={{
                        padding: "8px 12px",
                        borderRadius: 8,
                        border: "1px solid rgba(232,238,252,0.25)",
                        background: "transparent",
                        color: "#e8eefc",
                        cursor: "pointer"
                      }}
                    >
                      Save
                    </button>
                  </form>
                </td>
                <td style={{ padding: 12, fontSize: 12, opacity: 0.8, fontFamily: "monospace" }}>{c.id}</td>
                <td style={{ padding: 12, fontSize: 13, opacity: 0.85 }}>
                  {new Date(c.created_at).toLocaleString()}
                </td>
                <td style={{ padding: 12, verticalAlign: "top" }}>
                  <form action={startImpersonate} style={{ margin: 0 }}>
                    <input type="hidden" name="clientId" value={c.id} />
                    <button
                      type="submit"
                      style={{
                        padding: "8px 12px",
                        borderRadius: 8,
                        border: "none",
                        background: "#2a8f5a",
                        color: "#fff",
                        cursor: "pointer",
                        fontWeight: 600,
                        whiteSpace: "nowrap"
                      }}
                    >
                      Login as client
                    </button>
                  </form>
                  <div style={{ marginTop: 8 }}>
                    <Link href={`/admin/leads?client_id=${c.id}`} style={{ color: "#a8c4ff", fontSize: 13 }}>
                      View leads
                    </Link>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
