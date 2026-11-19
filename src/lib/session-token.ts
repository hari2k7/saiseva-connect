// Signed login cookie (JWT, HS256). Edge-safe: used by both middleware and server code.
// Holds only the user id and token_version; everything else is read from the database.
import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "sssso_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 90; // 90 days
export const SESSION_RENEW_AFTER = 60 * 60 * 24; // re-issue once a day, so active users never expire

export type SessionClaims = { uid: number; tv: number; iat: number };

function getSecret(): Uint8Array {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("SESSION_SECRET is missing or shorter than 32 characters.");
  }
  return new TextEncoder().encode(secret);
}

export async function signSession(uid: number, tv: number): Promise<string> {
  return new SignJWT({ uid, tv })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE}s`)
    .sign(getSecret());
}

export async function verifySession(token: string | undefined): Promise<SessionClaims | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecret(), { algorithms: ["HS256"] });
    if (typeof payload.uid !== "number" || typeof payload.tv !== "number" || typeof payload.iat !== "number") {
      return null;
    }
    return { uid: payload.uid, tv: payload.tv, iat: payload.iat };
  } catch {
    return null;
  }
}

export const sessionCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: SESSION_MAX_AGE,
};
