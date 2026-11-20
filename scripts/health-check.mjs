#!/usr/bin/env node
// Daily health check (run by .github/workflows/health-check.yml, or by hand):
//   1. Keeps Supabase awake (a real query every day, so the 7-day pause never starts)
//   2. Space: database size vs the plan limit, Cloudinary usage vs its monthly allowance
//   3. Errors the app recorded in the last 24 hours (table app_errors)
//   4. The live site answers
// Exits with code 1 when something needs attention; GitHub then emails the failure.
//
// Usage: node --env-file=.env scripts/health-check.mjs      (APP_URL optional locally)
// Settings (env): DATABASE_URL, CLOUDINARY_CLOUD_NAME/_API_KEY/_API_SECRET, APP_URL,
//                 DB_LIMIT_MB (default 500), WARN_PERCENT (default 80)
import pg from "pg";
import cloudinaryPkg from "cloudinary";

const WARN = Number(process.env.WARN_PERCENT) || 80;
const DB_LIMIT_MB = Number(process.env.DB_LIMIT_MB) || 500;
const problems = [];
const lines = [];
const say = (s) => { lines.push(s); console.log(s); };

// ---- 1-3: database ----
const db = new pg.Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 20000 });
try {
  await db.connect();
  await db.query("SELECT 1"); // keep-alive
  const sizeMb = Number((await db.query("SELECT pg_database_size(current_database()) / 1048576.0 AS mb")).rows[0].mb);
  const pct = (sizeMb / DB_LIMIT_MB) * 100;
  say(`Database: reachable. Size ${sizeMb.toFixed(1)} MB of ${DB_LIMIT_MB} MB (${pct.toFixed(1)}%).`);
  if (pct >= WARN) problems.push(`Database is ${pct.toFixed(0)}% full (${sizeMb.toFixed(0)} of ${DB_LIMIT_MB} MB).`);

  const counts = (await db.query(`SELECT
      (SELECT COUNT(*)::int FROM activities) AS activities,
      (SELECT COUNT(*)::int FROM activities WHERE created_at > now() - interval '24 hours') AS new_today`)).rows[0];
  say(`Activities: ${counts.activities} in total, ${counts.new_today} added in the last 24 hours.`);

  const hasErrors = (await db.query(`SELECT to_regclass('public.app_errors') IS NOT NULL AS ok`)).rows[0].ok;
  if (hasErrors) {
    const errs = (await db.query(`
      SELECT source, where_from, COUNT(*)::int AS n, MAX(created_at) AS last, (array_agg(message ORDER BY created_at DESC))[1] AS message
        FROM app_errors WHERE created_at > now() - interval '24 hours'
       GROUP BY source, where_from ORDER BY n DESC LIMIT 10`)).rows;
    const total = errs.reduce((s, e) => s + e.n, 0);
    if (total === 0) {
      say("Errors: none in the last 24 hours.");
    } else {
      say(`Errors: ${total} in the last 24 hours:`);
      for (const e of errs) say(`  - ${e.n} x ${e.source} (${e.where_from}): ${String(e.message).slice(0, 160)}`);
      problems.push(`${total} app error(s) in the last 24 hours (see the list in the job summary).`);
    }
    const pruned = await db.query(`DELETE FROM app_errors WHERE created_at < now() - interval '90 days'`);
    if (pruned.rowCount) say(`Removed ${pruned.rowCount} error records older than 90 days.`);
  } else {
    say("Errors: table app_errors not found (run migration 2026-11-25).");
    problems.push("Error log table missing: run database/migrations/2026-11-25_app_errors.sql.");
  }
} catch (e) {
  say(`Database: NOT reachable (${e.message}).`);
  problems.push(`Database not reachable: ${e.message}`);
} finally {
  await db.end().catch(() => {});
}

// ---- 2: Cloudinary ----
if (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET) {
  try {
    const cld = cloudinaryPkg.v2;
    cld.config({ cloud_name: process.env.CLOUDINARY_CLOUD_NAME, api_key: process.env.CLOUDINARY_API_KEY, api_secret: process.env.CLOUDINARY_API_SECRET, secure: true });
    const u = await cld.api.usage();
    const used = Number(u.credits?.usage ?? 0), limit = Number(u.credits?.limit ?? 0);
    const pct = u.credits?.used_percent != null ? Number(u.credits.used_percent) : limit ? (used / limit) * 100 : 0;
    const storageMb = Number(u.storage?.usage ?? 0) / 1048576;
    say(`Photos (Cloudinary, ${u.plan} plan): ${used.toFixed(2)} of ${limit} credits used this month (${pct.toFixed(1)}%), ${storageMb.toFixed(1)} MB stored, ${u.resources ?? "?"} files.`);
    if (pct >= WARN) problems.push(`Cloudinary is at ${pct.toFixed(0)}% of its monthly allowance.`);
  } catch (e) {
    say(`Photos (Cloudinary): could not check (${e.message || e.error?.message || e}).`);
    problems.push("Cloudinary usage could not be checked.");
  }
} else {
  say("Photos (Cloudinary): not checked (CLOUDINARY_* settings missing).");
}

// ---- 4: live site ----
if (process.env.APP_URL) {
  const url = process.env.APP_URL.replace(/\/+$/, "") + "/";
  try {
    const t = Date.now();
    const r = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(30000) });
    const ms = Date.now() - t;
    if (r.status === 200) say(`Website: up (${url} answered in ${ms} ms).`);
    else { say(`Website: answered ${r.status} (${url}).`); problems.push(`Website answered ${r.status} instead of 200.`); }
  } catch (e) {
    say(`Website: NOT reachable (${url}: ${e.message}).`);
    problems.push(`Website not reachable: ${e.message}`);
  }
} else {
  say("Website: not checked (APP_URL not set).");
}

// ---- result ----
const ok = problems.length === 0;
say(ok ? "\nRESULT: all good." : `\nRESULT: ${problems.length} problem(s):\n` + problems.map((p) => `  * ${p}`).join("\n"));
if (process.env.GITHUB_STEP_SUMMARY) {
  const { appendFileSync } = await import("node:fs");
  appendFileSync(process.env.GITHUB_STEP_SUMMARY,
    `## SaiSeva Connect daily health check: ${ok ? "all good ✅" : `${problems.length} problem(s) ❌`}\n\n` +
    (ok ? "" : problems.map((p) => `- **${p}**`).join("\n") + "\n\n") +
    "```\n" + lines.join("\n") + "\n```\n");
}
process.exit(ok ? 0 : 1);
