"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getPool } from "@/lib/db";
import { getSession } from "@/lib/auth/session";
import { requireAdmin } from "@/lib/auth/guards";
import { hashPassword, verifyPassword } from "@/lib/auth/password";

export async function loginAction(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const nextRaw = String(formData.get("next") ?? "").trim() || "/";
  const next = nextRaw.startsWith("/") && !nextRaw.startsWith("//") ? nextRaw : "/";

  if (!process.env.AUTH_SECRET || process.env.AUTH_SECRET.length < 32) {
    throw new Error("AUTH_SECRET must be set to at least 32 characters");
  }

  const { rows } = await getPool().query<{
    id: string;
    email: string;
    password_hash: string;
    role: "admin" | "client";
    client_id: string | null;
  }>(`select id, email, password_hash, role, client_id from users where lower(email) = lower($1) limit 1`, [email]);

  const user = rows[0];
  if (!user || !(await verifyPassword(password, user.password_hash))) {
    redirect(`/login?error=1&next=${encodeURIComponent(next)}`);
  }

  const session = await getSession();
  session.userId = user.id;
  session.email = user.email;
  session.role = user.role;
  session.clientId = user.client_id ?? undefined;
  delete session.impersonatingClientId;
  await session.save();

  redirect(next);
}

export async function logoutAction() {
  const session = await getSession();
  session.destroy();
  redirect("/login");
}

export async function startImpersonate(formData: FormData) {
  await requireAdmin();
  const clientId = String(formData.get("clientId") ?? "").trim();
  if (!clientId) redirect("/admin/clients");

  const { rows } = await getPool().query(`select id from clients where id = $1`, [clientId]);
  if (!rows[0]) redirect("/admin/clients");

  const session = await getSession();
  session.impersonatingClientId = clientId;
  await session.save();
  redirect("/dashboard");
}

export async function stopImpersonate() {
  const session = await getSession();
  if (session.role !== "admin") redirect("/login");
  delete session.impersonatingClientId;
  await session.save();
  redirect("/admin");
}

export async function createClientAction(formData: FormData) {
  await requireAdmin();
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return;
  await getPool().query(`insert into clients (name) values ($1)`, [name]);
  revalidatePath("/admin");
  revalidatePath("/admin/clients");
}

export async function updateClientAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  if (!id || !name) return;
  await getPool().query(`update clients set name = $1 where id = $2`, [name, id]);
  revalidatePath("/admin/clients");
}

export async function createUserAction(formData: FormData) {
  await requireAdmin();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const role = String(formData.get("role") ?? "") as "admin" | "client";
  const clientIdRaw = String(formData.get("client_id") ?? "").trim();

  if (!email || password.length < 6) return;
  if (role !== "admin" && role !== "client") return;
  if (role === "client" && !clientIdRaw) return;
  if (role === "admin" && clientIdRaw) return;

  const hash = await hashPassword(password);
  if (role === "admin") {
    try {
      await getPool().query(
        `insert into users (email, password_hash, role, client_id) values ($1,$2,'admin',null)`,
        [email, hash]
      );
    } catch (e: unknown) {
      const code = (e as { code?: string }).code;
      if (code === "23505") redirect("/admin/users?err=duplicate");
      throw e;
    }
  } else {
    try {
      await getPool().query(
        `insert into users (email, password_hash, role, client_id) values ($1,$2,'client',$3)`,
        [email, hash, clientIdRaw]
      );
    } catch (e: unknown) {
      const code = (e as { code?: string }).code;
      if (code === "23505") redirect("/admin/users?err=duplicate");
      throw e;
    }
  }
  revalidatePath("/admin/users");
}
