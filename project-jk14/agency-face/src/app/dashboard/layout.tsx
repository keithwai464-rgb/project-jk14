import { redirect } from "next/navigation";
import Link from "next/link";
import type { ReactNode } from "react";
import { requireClientDashboardAccess } from "@/lib/auth/guards";
import { getPool } from "@/lib/db";
import { logoutAction, stopImpersonate } from "@/app/admin/actions";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const { session, effectiveClientId } = await requireClientDashboardAccess();
  const { rows } = await getPool().query<{ name: string }>(`select name from clients where id = $1`, [
    effectiveClientId
  ]);
  const clientName = rows[0]?.name ?? effectiveClientId;

  return (
    <div>
      <header
        style={{
          display: "flex",
          alignItems: "center",
          gap: 16,
          padding: "12px 24px",
          borderBottom: "1px solid rgba(232,238,252,0.12)",
          background: "rgba(0,0,0,0.25)"
        }}
      >
        <strong>JK14</strong>
        <span style={{ opacity: 0.85, fontSize: 14 }}>{clientName}</span>
        <span style={{ flex: 1 }} />
        {session.role === "admin" ? (
          <Link href="/admin" style={{ color: "#a8c4ff", fontSize: 14 }}>
            Admin
          </Link>
        ) : null}
        <form action={logoutAction} style={{ margin: 0 }}>
          <button
            type="submit"
            style={{
              background: "transparent",
              border: "1px solid rgba(232,238,252,0.25)",
              color: "#e8eefc",
              borderRadius: 8,
              padding: "6px 12px",
              cursor: "pointer",
              fontSize: 13
            }}
          >
            Log out
          </button>
        </form>
      </header>

      {session.impersonatingClientId ? (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 16,
            padding: "10px 24px",
            background: "rgba(61, 111, 217, 0.25)",
            borderBottom: "1px solid rgba(232,238,252,0.1)",
            fontSize: 14
          }}
        >
          <span>
            Admin view: you are acting as <strong>{clientName}</strong>.
          </span>
          <form action={stopImpersonate} style={{ margin: 0 }}>
            <button
              type="submit"
              style={{
                padding: "6px 12px",
                borderRadius: 8,
                border: "none",
                background: "#e8eefc",
                color: "#0b0f1a",
                cursor: "pointer",
                fontWeight: 600,
                fontSize: 13
              }}
            >
              Exit client view
            </button>
          </form>
        </div>
      ) : null}

      {children}
    </div>
  );
}
