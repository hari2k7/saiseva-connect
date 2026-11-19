// Shared server-side input checks. The browser enforces some of these too,
// but the server must not trust it (offline payloads, old app versions, tampering).

export const MAX_COUNT = 100_000; // far above any real camp, far below the INTEGER column limit

// Count fields: blank -> 0; otherwise a whole number 0..MAX_COUNT, else null (invalid).
export function toCount(raw: unknown): number | null {
  const s = raw == null ? "" : String(raw).trim();
  if (s === "") return 0;
  if (!/^\d+$/.test(s)) return null;
  const n = Number(s);
  return n <= MAX_COUNT ? n : null;
}

// A real calendar date in YYYY-MM-DD form.
export function isYMD(s: unknown): s is string {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export function todayIST(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

// Trimmed optional text with a length cap; "" -> null.
export function optText(raw: unknown, max: number): string | null {
  if (raw == null) return null;
  const s = String(raw).trim();
  return s === "" ? null : s.slice(0, max);
}

export function isHHMM(s: unknown): boolean {
  return typeof s === "string" && /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(s);
}
