import { getIronSession, type SessionOptions } from "iron-session";
import { cookies } from "next/headers";

export type SessionData = {
  userId?: string;
  email?: string;
  role?: "admin" | "client";
  /** Set for client-role users only */
  clientId?: string;
  /** Admin-only: act as this tenant on /dashboard */
  impersonatingClientId?: string;
};

export const sessionOptions: SessionOptions = {
  password: process.env.AUTH_SECRET ?? "",
  cookieName: "jk14_session",
  cookieOptions: {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 14
  }
};

export async function getSession() {
  const cookieStore = await cookies();
  return getIronSession<SessionData>(cookieStore, sessionOptions);
}
