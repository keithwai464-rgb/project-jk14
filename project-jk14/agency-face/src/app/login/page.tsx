import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { loginAction } from "@/app/admin/actions";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const session = await getSession();
  if (session.userId) {
    redirect("/");
  }

  const { next: nextParam, error } = await searchParams;
  const nextSafe =
    nextParam?.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/";

  return (
    <main style={{ maxWidth: 420, margin: "80px auto", padding: 24 }}>
      <h1 style={{ marginTop: 0 }}>Sign in</h1>
      {error ? (
        <p style={{ color: "#ff8a8a", fontSize: 14 }}>Invalid email or password.</p>
      ) : null}
      <form action={loginAction} style={{ display: "grid", gap: 14, marginTop: 16 }}>
        <input type="hidden" name="next" value={nextSafe} />
        <label style={{ display: "grid", gap: 6, fontSize: 14 }}>
          Email
          <input
            name="email"
            type="email"
            required
            autoComplete="email"
            style={{
              padding: "12px 14px",
              borderRadius: 10,
              border: "1px solid rgba(232,238,252,0.2)",
              background: "rgba(0,0,0,0.35)",
              color: "#e8eefc"
            }}
          />
        </label>
        <label style={{ display: "grid", gap: 6, fontSize: 14 }}>
          Password
          <input
            name="password"
            type="password"
            required
            autoComplete="current-password"
            style={{
              padding: "12px 14px",
              borderRadius: 10,
              border: "1px solid rgba(232,238,252,0.2)",
              background: "rgba(0,0,0,0.35)",
              color: "#e8eefc"
            }}
          />
        </label>
        <button
          type="submit"
          style={{
            marginTop: 8,
            padding: "12px 16px",
            borderRadius: 10,
            border: "none",
            background: "#3d6fd9",
            color: "#fff",
            fontWeight: 600,
            cursor: "pointer"
          }}
        >
          Continue
        </button>
      </form>
      <p style={{ marginTop: 24, fontSize: 12, opacity: 0.65 }}>
        Demo (after running <code>db/init.sql</code>): <code>admin@jk14.local</code> / <code>password</code> or{" "}
        <code>owner@demo.rent</code> / <code>password</code>
      </p>
    </main>
  );
}
