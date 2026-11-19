import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { query } from "./db";
import { SESSION_COOKIE, sessionCookieOptions, signSession, verifySession } from "./session-token";

// Login: bcrypt-hashed passwords (users.password_hash) and a signed JWT cookie.
// The cookie only proves "user X, token_version N". Every request re-reads the user
// from the database, so deactivating an account or resetting its password takes
// effect immediately, and the displayed name is always current.

export type SessionUser = {
  id: number;
  name: string;
  username: string;
  role: "convenor" | "operator" | "admin";
  samithi_id: number | null;
};

// Used when the account does not exist, so a wrong account and a wrong password take the same time.
const DUMMY_HASH = "$2a$10$CvYXWgNa81oqpz7ZWyiNJeQc/IwmQ5NXzQ2LmiERxAmYxvotEGXzu";

export async function login(userId: number, password: string): Promise<SessionUser | null> {
  const rows = await query(
    `SELECT id, name, username, role, samithi_id, password_hash, token_version
       FROM users
      WHERE id = $1 AND is_active = TRUE`,
    [userId]
  );
  const user = rows[0];

  const ok = await bcrypt.compare(password, user?.password_hash ?? DUMMY_HASH);
  if (!user || !user.password_hash || !ok) return null;

  cookies().set(SESSION_COOKIE, await signSession(user.id, user.token_version), sessionCookieOptions);
  await query(`UPDATE users SET last_login_at = now() WHERE id = $1`, [user.id]);

  return { id: user.id, name: user.name, username: user.username, role: user.role, samithi_id: user.samithi_id };
}

export function logout() {
  cookies().delete(SESSION_COOKIE);
}

// Cached per request, so many calls in one page cost one database lookup.
export const getSession = cache(async (): Promise<SessionUser | null> => {
  const claims = await verifySession(cookies().get(SESSION_COOKIE)?.value);
  if (!claims) return null;

  const rows = await query(
    `SELECT id, name, username, role, samithi_id
       FROM users
      WHERE id = $1 AND is_active = TRUE AND token_version = $2`,
    [claims.uid, claims.tv]
  );
  return (rows[0] as SessionUser) ?? null;
});

export async function requireSession(): Promise<SessionUser> {
  const session = await getSession();
  if (!session) redirect("/");
  return session;
}
