import type { CSSProperties } from "react";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth/guards";
import { logoutAction } from "./actions";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();

  const navStyle: CSSProperties = {
    display: "flex",
    gap: 16,
    alignItems: "center",
    padding: "12px 24px",
    borderBottom: "1px solid rgba(232,238,252,0.12)",
    background: "rgba(0,0,0,0.25)"
  };

  return (
    <div>
      <nav style={navStyle}>
        <strong style={{ marginRight: 12 }}>JK14 Admin</strong>
        <Link href="/admin" style={{ color: "#a8c4ff" }}>
          Overview
        </Link>
        <Link href="/admin/clients" style={{ color: "#a8c4ff" }}>
          Clients
        </Link>
        <Link href="/admin/leads" style={{ color: "#a8c4ff" }}>
          All leads
        </Link>
        <Link href="/admin/users" style={{ color: "#a8c4ff" }}>
          Users
        </Link>
        <span style={{ flex: 1 }} />
        <Link href="/admin/clients" style={{ color: "#8fcea0", fontSize: 13 }}>
          Login as client
        </Link>
        <form action={logoutAction} style={{ margin: 0 }}>
          <button
            type="submit"
            style={{
              background: "transparent",
              border: "1px solid rgba(232,238,252,0.25)",
              color: "#e8eefc",
              borderRadius: 8,
              padding: "6px 12px",
              cursor: "pointer"
            }}
          >
            Log out
          </button>
        </form>
      </nav>
      <div style={{ padding: 24, maxWidth: 1200, margin: "0 auto" }}>{children}</div>
    </div>
  );
}
