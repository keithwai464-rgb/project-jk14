import { getPool } from "@/lib/db";
import { createUserAction } from "../actions";

export const dynamic = "force-dynamic";

type UserRow = {
  id: string;
  email: string;
  role: string;
  client_id: string | null;
  client_name: string | null;
};

export default async function AdminUsersPage({
  searchParams
}: {
  searchParams: Promise<{ err?: string }>;
}) {
  const { err } = await searchParams;
  const pool = getPool();
  const { rows } = await pool.query<UserRow>(
    `select u.id, u.email, u.role::text, u.client_id, c.name as client_name
       from users u
       left join clients c on c.id = u.client_id
       order by u.role desc, u.email`
  );

  const { rows: clients } = await pool.query<{ id: string; name: string }>(
    `select id, name from clients order by name`
  );

  return (
    <main>
      <h1 style={{ marginTop: 0 }}>Users</h1>
      {err === "duplicate" ? (
        <p style={{ color: "#ff8a8a", fontSize: 14 }}>That email is already in use.</p>
      ) : null}
      <p style={{ opacity: 0.85 }}>Admins have full platform access. Client users only see their tenant&apos;s data.</p>

      <section style={{ marginTop: 28, marginBottom: 36 }}>
        <h2 style={{ fontSize: 16 }}>Create user</h2>
        <form
          action={createUserAction}
          style={{
            marginTop: 12,
            display: "grid",
            gap: 12,
            maxWidth: 420,
            padding: 16,
            borderRadius: 12,
            border: "1px solid rgba(232,238,252,0.12)",
            background: "rgba(255,255,255,0.03)"
          }}
        >
          <label style={{ display: "grid", gap: 6, fontSize: 13 }}>
            Email
            <input
              name="email"
              type="email"
              required
              style={{
                padding: "10px 12px",
                borderRadius: 8,
                border: "1px solid rgba(232,238,252,0.2)",
                background: "rgba(0,0,0,0.35)",
                color: "#e8eefc"
              }}
            />
          </label>
          <label style={{ display: "grid", gap: 6, fontSize: 13 }}>
            Password (min 6 chars)
            <input
              name="password"
              type="password"
              required
              minLength={6}
              style={{
                padding: "10px 12px",
                borderRadius: 8,
                border: "1px solid rgba(232,238,252,0.2)",
                background: "rgba(0,0,0,0.35)",
                color: "#e8eefc"
              }}
            />
          </label>
          <label style={{ display: "grid", gap: 6, fontSize: 13 }}>
            Role
            <select
              name="role"
              required
              style={{
                padding: "10px 12px",
                borderRadius: 8,
                border: "1px solid rgba(232,238,252,0.2)",
                background: "rgba(0,0,0,0.35)",
                color: "#e8eefc"
              }}
            >
              <option value="client">client</option>
              <option value="admin">admin</option>
            </select>
          </label>
          <label style={{ display: "grid", gap: 6, fontSize: 13 }}>
            Client (required for client role)
            <select
              name="client_id"
              style={{
                padding: "10px 12px",
                borderRadius: 8,
                border: "1px solid rgba(232,238,252,0.2)",
                background: "rgba(0,0,0,0.35)",
                color: "#e8eefc"
              }}
            >
              <option value="">—</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            style={{
              padding: "10px 16px",
              borderRadius: 8,
              border: "none",
              background: "#3d6fd9",
              color: "#fff",
              cursor: "pointer",
              fontWeight: 600,
              justifySelf: "start"
            }}
          >
            Create user
          </button>
        </form>
      </section>

      <div style={{ overflow: "auto", borderRadius: 12, border: "1px solid rgba(232,238,252,0.12)" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ background: "rgba(255,255,255,0.04)", textAlign: "left" }}>
              {["Email", "Role", "Client"].map((h) => (
                <th key={h} style={{ padding: 12, fontSize: 12, fontWeight: 600 }}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((u) => (
              <tr key={u.id} style={{ borderTop: "1px solid rgba(232,238,252,0.08)" }}>
                <td style={{ padding: 12 }}>{u.email}</td>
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
                    {u.role}
                  </span>
                </td>
                <td style={{ padding: 12, opacity: 0.9 }}>{u.client_name ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
