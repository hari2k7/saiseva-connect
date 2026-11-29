// Records errors in app_errors so the daily health check can email a summary
// (see scripts/health-check.mjs and .github/workflows/health-check.yml).
// Never throws: logging must not turn one problem into two.
import { pool } from "./db";

const cut = (s: unknown, n: number) => (s == null ? null : String(s).slice(0, n));

// Some libraries reject with plain objects that carry credentials (Cloudinary's errors include
// request_options.auth = "<api key>:<api secret>"). Never store or print those parts.
const SECRET_KEYS = new Set(["auth", "authorization", "headers", "request_options", "query_params", "api_key", "api_secret", "password", "password_hash", "connectionString", "token"]);
const safeJson = (v: unknown) => {
  try {
    return JSON.stringify(v ?? "unknown", (k, val) => (SECRET_KEYS.has(k) ? "[hidden]" : val));
  } catch {
    return "unknown";
  }
};
// Also hide anything that looks like a database address or "key:secret@" pair inside text.
const scrub = (s: string) => s.replace(/postgres(ql)?:\/\/\S+/gi, "<database url>").replace(/\b\d{6,}:[A-Za-z0-9_-]{10,}\b/g, "<credentials>");

export async function logError(
  source: string,
  error: unknown,
  opts: { userId?: number | null; detail?: string; whereFrom?: "server" | "browser" } = {}
): Promise<void> {
  const err = error as any;
  const message = scrub(String(err?.message ?? err?.error?.message ?? (typeof err === "string" ? err : safeJson(err))));
  console.error(`[${source}]`, message, err?.stack ? `\n${scrub(String(err.stack))}` : "");
  try {
    await pool.query(
      `INSERT INTO app_errors (source, message, detail, user_id, where_from) VALUES ($1, $2, $3, $4, $5)`,
      [cut(source, 200), cut(message, 1000) || "unknown", cut(scrub(String(opts.detail ?? err?.stack ?? "")) || null, 4000), opts.userId ?? null, opts.whereFrom ?? "server"]
    );
  } catch (e: any) {
    // e.g. the database itself is down: the console line above is all we can do.
    console.error("logError could not record the error:", scrub(String(e?.message || "unknown")));
  }
}
