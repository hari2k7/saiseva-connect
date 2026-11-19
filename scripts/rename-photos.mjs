#!/usr/bin/env node
// One-time: gives photos saved before readable names existed their readable name, e.g.
//   saiseva/Pollachi/2026-11/2026-11-08_Eye-Camp_A76_1
// New saves are renamed automatically (renameActivityPhotos in src/lib/photos.ts; keep the
// naming below in step with readablePhotoId there). Safe to run more than once.
//
// Usage (from the project root):
//   node --env-file=.env scripts/rename-photos.mjs          # show what would change
//   node --env-file=.env scripts/rename-photos.mjs --apply  # rename
import pg from "pg";
import cloudinaryPkg from "cloudinary";

const cld = cloudinaryPkg.v2;
cld.config({ cloud_name: process.env.CLOUDINARY_CLOUD_NAME, api_key: process.env.CLOUDINARY_API_KEY, api_secret: process.env.CLOUDINARY_API_SECRET, secure: true });
const apply = process.argv.includes("--apply");

const slug = (s) => s.normalize("NFKD").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "x";
const readable = (a, n) => `saiseva/${slug(a.samithi)}/${a.date.slice(0, 7)}/${a.date}_${slug(a.type)}_A${a.activity_id}_${n}`;

const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
try {
  const rows = (await db.query(`
    SELECT p.id, p.public_id, p.activity_id, s.name AS samithi, w.name AS wing, t.name AS type,
           to_char(a.activity_date, 'YYYY-MM-DD') AS date,
           ROW_NUMBER() OVER (PARTITION BY p.activity_id ORDER BY p.sort_order, p.id) AS n
      FROM activity_photos p
      JOIN activities a ON a.id = p.activity_id
      JOIN samithis s ON s.id = a.samithi_id
      JOIN wings w ON w.id = a.wing_id
      JOIN activity_types t ON t.id = a.activity_type_id
     WHERE a.activity_date IS NOT NULL
     ORDER BY p.activity_id, n`)).rows;
  // Only photos that don't have a readable name yet. Numbers already given are never changed
  // (same rule as the app): unnamed photos get the next numbers after the activity's highest.
  const numberOf = (r) => { const m = r.public_id.match(new RegExp(`_A${r.activity_id}_(\\d+)$`)); return m ? Number(m[1]) : null; };
  const highest = new Map();
  for (const r of rows) { const n = numberOf(r); if (n) highest.set(r.activity_id, Math.max(highest.get(r.activity_id) || 0, n)); }
  const plan = rows.filter((r) => numberOf(r) === null).map((r) => {
    const n = (highest.get(r.activity_id) || 0) + 1;
    highest.set(r.activity_id, n);
    return { ...r, target: readable(r, n) };
  });
  console.log(`${rows.length} photos, ${plan.length} to rename${apply ? "" : " (dry run; add --apply to rename)"}`);
  for (const p of plan) console.log(`  A${p.activity_id}: ${p.public_id}\n      -> ${p.target}`);
  if (!apply || plan.length === 0) process.exit(0);

  let done = 0;
  for (const p of plan) {
    try {
      const tmp = `${p.target}_tmp${Math.random().toString(36).slice(2, 8)}`;
      await cld.uploader.rename(p.public_id, tmp, { type: "authenticated", to_type: "authenticated", overwrite: false, invalidate: true });
      await db.query(`UPDATE activity_photos SET public_id = $1 WHERE id = $2`, [tmp, p.id]);
      p.tmp = tmp;
    } catch (e) {
      console.error(`  failed (step 1) for ${p.public_id}:`, e.message || e.error?.message || e);
    }
  }
  for (const p of plan.filter((x) => x.tmp)) {
    try {
      await cld.uploader.rename(p.tmp, p.target, { type: "authenticated", to_type: "authenticated", overwrite: false, invalidate: true });
      await db.query(`UPDATE activity_photos SET public_id = $1 WHERE id = $2`, [p.target, p.id]);
      await cld.api.update(p.target, {
        type: "authenticated",
        tags: [slug(p.samithi), slug(p.wing), slug(p.type), p.date, `A${p.activity_id}`],
        context: { samithi: p.samithi, wing: p.wing, activity_type: p.type, date: p.date, activity: `A${p.activity_id}` },
      });
      done++;
    } catch (e) {
      console.error(`  failed (step 2) for ${p.tmp}:`, e.message || e.error?.message || e);
    }
  }
  console.log(`Renamed ${done} of ${plan.length} photos.`);
} finally {
  await db.end();
}
