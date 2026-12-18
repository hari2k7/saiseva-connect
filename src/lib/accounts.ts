// Shared checks for account details typed in Settings (Convenors, Logins, Samithis).
// Plain helpers (not server actions), so they can be imported by "use server" files.

export const MIN_PASSWORD_LENGTH = 6; // also shown in the password forms
const MAX_PASSWORD_LENGTH = 72; // bcrypt only uses the first 72 bytes

// A password typed by the operator/admin. Returns an error message, or null when it is fine.
export function checkCustomPassword(password: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) return `The password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  if (Buffer.byteLength(password, "utf8") > MAX_PASSWORD_LENGTH) return `The password is too long (at most ${MAX_PASSWORD_LENGTH} characters).`;
  if (password !== password.trim()) return "The password cannot start or end with a space.";
  return null;
}

// Accepts "98765 43210", "+91 98765-43210", "09876543210" etc.
// Returns the 10-digit number, "" for blank, or null if invalid.
export function normalisePhone(raw: string): string | null {
  const digits = raw.replace(/[\s\-()]/g, "").replace(/^\+?91(?=\d{10}$)/, "").replace(/^0(?=\d{10}$)/, "");
  if (digits === "") return "";
  return /^[6-9]\d{9}$/.test(digits) ? digits : null;
}

// Tidy a typed name: trim and collapse spaces.
export const cleanName = (raw: unknown) => String(raw ?? "").trim().replace(/\s+/g, " ");

// Login username for a new Samithi's convenor, in the same pattern as seed_data.sql
// ("Kuppanaicken Palayam" -> "kuppanaickenpalayam_convenor").
export function convenorUsername(samithiName: string): string {
  const slug = samithiName.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 40) || "samithi";
  return `${slug}_convenor`;
}
