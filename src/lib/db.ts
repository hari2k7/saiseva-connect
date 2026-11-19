import { Pool } from "pg";

// One pool per server instance. On Vercel every warm function instance has its own pool,
// so keep each pool small: the Supabase pooler has a fixed number of client slots shared
// by ALL instances. Many instances x a big pool = "max clients reached" errors under load.
const globalForDb = globalThis as unknown as { pgPool?: Pool };

export const pool =
  globalForDb.pgPool ??
  new Pool({
    connectionString: process.env.DATABASE_URL,
    max: Number(process.env.PG_POOL_MAX) || 3,
    idleTimeoutMillis: 10_000, // give idle connections back to the pooler quickly
    connectionTimeoutMillis: 10_000, // fail fast instead of hanging a request forever
  });

// A dropped idle connection (pooler restart, network blip) must not crash the process.
pool.on("error", (err) => {
  console.error("Postgres pool error (idle client):", err.message);
});

if (process.env.NODE_ENV !== "production") {
  globalForDb.pgPool = pool;
}

export async function query<T = any>(text: string, params?: any[]): Promise<T[]> {
  const result = await pool.query(text, params);
  return result.rows as T[];
}
