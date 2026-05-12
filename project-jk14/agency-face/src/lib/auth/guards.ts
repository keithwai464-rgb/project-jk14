import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";

export async function requireAdmin() {
  const session = await getSession();
  if (!session.userId || session.role !== "admin") {
    redirect("/login?next=/admin");
  }
  return session;
}

/** Client users, or admins impersonating a client (dashboard scope). */
export async function requireClientDashboardAccess() {
  const session = await getSession();
  if (!session.userId) {
    redirect("/login?next=/dashboard");
  }
  if (session.role === "client" && session.clientId) {
    return { session, effectiveClientId: session.clientId };
  }
  if (session.role === "admin" && session.impersonatingClientId) {
    return { session, effectiveClientId: session.impersonatingClientId };
  }
  redirect("/admin");
}
