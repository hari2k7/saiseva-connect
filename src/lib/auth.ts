import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { query } from "./db";

// ============================================================
// PHASE 1 AUTH — HARDCODED CREDENTIALS, PLAINTEXT PASSWORDS
//
// This is intentionally minimal, per the project decision to defer
// real authentication. It checks username/password against the
// `users` table (seeded with plaintext passwords) and stores the
// logged-in user's id in a plain cookie.
//
// BEFORE REAL USERS TOUCH THIS SYSTEM:
//   - Replace with hashed passwords (bcrypt/argon2)
//   - Replace the cookie with a signed/encrypted session (or swap
//     this whole module for Supabase Auth / Clerk / NextAuth)
//   - Add rate limiting on login attempts
// ============================================================

const SESSION_COOKIE = "sssso_session";

export type SessionUser = {
  id: number;
  name: string;
  username: string;
  role: "convenor" | "operator" | "admin";
  samithi_id: number | null;
};

export async function login(username: string, password: string): Promise<SessionUser | null> {
  const rows = await query<SessionUser>(
    `SELECT id, name, username, role, samithi_id
     FROM users
     WHERE username = $1 AND password = $2 AND is_active = TRUE`,
    [username, password]
  );

  if (rows.length === 0) return null;

  const user = rows[0];
  cookies().set(SESSION_COOKIE, JSON.stringify(user), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7, // 7 days
  });

  return user;
}

export function logout() {
  cookies().delete(SESSION_COOKIE);
}

export function getSession(): SessionUser | null {
  const raw = cookies().get(SESSION_COOKIE)?.value;
  if (!raw) return null;
  try {
    return JSON.parse(raw) as SessionUser;
  } catch {
    return null;
  }
}

export function requireSession(): SessionUser {
  const session = getSession();
  if (!session) redirect("/");
  return session;
}
