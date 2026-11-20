// Records errors in app_errors so the daily health check can email a summary
// (see scripts/health-check.mjs and .github/workflows/health-check.yml).
// Never throws: logging must not turn one problem into two.
import { pool } from "./db";

const cut = (s: unknown, n: number) => (s == null ? null : String(s).slice(0, n));

export async function logError(
  source: string,
  error: unknown,
  opts: { userId?: number | null; detail?: string; whereFrom?: "server" | "browser" } = {}
): Promise<void> {
  const err = error as any;
  const message = err?.message ?? (typeof err === "string" ? err : JSON.stringify(err ?? "unknown"));
  console.error(`[${source}]`, error);
  try {
    await pool.query(
      `INSERT INTO app_errors (source, message, detail, user_id, where_from) VALUES ($1, $2, $3, $4, $5)`,
      [cut(source, 200), cut(message, 1000) || "unknown", cut(opts.detail ?? err?.stack, 4000), opts.userId ?? null, opts.whereFrom ?? "server"]
    );
  } catch (e: any) {
    // e.g. the database itself is down: the console line above is all we can do.
    console.error("logError could not record the error:", e?.message || e);
  }
}
