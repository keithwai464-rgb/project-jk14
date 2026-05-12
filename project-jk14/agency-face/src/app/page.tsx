import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await getSession();
  if (!session.userId) {
    redirect("/login");
  }
  if (session.role === "admin" && !session.impersonatingClientId) {
    redirect("/admin");
  }
  redirect("/dashboard");
}
