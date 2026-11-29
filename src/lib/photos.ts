// Activity photos: ALL storage-provider code lives in this file (Cloudinary today).
// To move to another provider, re-implement these functions; nothing else changes.
//
// How it works
// - Photos are stored privately ("authenticated" type). Every view link is signed and stops
//   working if altered, so photos can't be found by guessing addresses.
// - Phones upload straight to Cloudinary (not through Vercel) using a short-lived signature
//   that only allows uploads into one folder: saiseva/s<samithiId>/<ref>
//     ref = the entry's client_ref for a new activity, or "act-<id>" when editing a draft.
// - On save, the server links only photos from that folder, checks they really exist,
//   and records them in activity_photos.
import { v2 as cloudinary } from "cloudinary";
import { query } from "./db";
import { logError } from "./errors";

export const PHOTO_LIMIT = 4;
const ROOT = "saiseva";

let configured = false;
function cld() {
  if (!configured) {
    const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;
    if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
      throw new Error("Cloudinary settings are missing (CLOUDINARY_CLOUD_NAME / _API_KEY / _API_SECRET).");
    }
    cloudinary.config({
      cloud_name: CLOUDINARY_CLOUD_NAME,
      api_key: CLOUDINARY_API_KEY,
      api_secret: CLOUDINARY_API_SECRET,
      secure: true,
    });
    configured = true;
  }
  return cloudinary;
}

export const isRef = (s: unknown): s is string => typeof s === "string" && /^[A-Za-z0-9-]{8,64}$/.test(s);

export function photoFolder(samithiId: number, ref: string): string {
  return `${ROOT}/s${samithiId}/${ref}`;
}

const isSafeId = (id: string) => /^[A-Za-z0-9/_-]{1,200}$/.test(id) && !id.includes("..");
export const inFolder = (publicId: string, folder: string) => isSafeId(publicId) && publicId.startsWith(folder + "/");

export type UploadTicket = {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  signature: string;
  folder: string;
  type: "authenticated";
};

// Permission for the phone to upload into one folder (Cloudinary accepts it for about an hour).
export function signUpload(folder: string): UploadTicket {
  const c = cld();
  const timestamp = Math.floor(Date.now() / 1000);
  const params = { folder, timestamp, type: "authenticated" };
  const signature = c.utils.api_sign_request(params, process.env.CLOUDINARY_API_SECRET as string);
  return {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME as string,
    apiKey: process.env.CLOUDINARY_API_KEY as string,
    timestamp,
    signature,
    folder,
    type: "authenticated",
  };
}

// Signed links: a small square thumbnail and a full-size view (resized, auto quality/format).
export function photoUrls(publicId: string) {
  const c = cld();
  const url = (t: object) => c.url(publicId, { type: "authenticated", sign_url: true, secure: true, transformation: [t] });
  return {
    thumb: url({ width: 320, height: 320, crop: "fill", gravity: "auto", quality: "auto", fetch_format: "auto" }),
    full: url({ width: 1600, crop: "limit", quality: "auto", fetch_format: "auto" }),
  };
}

// For the Official PDF: the photos themselves (not links), downloaded on the server as small JPEGs
// (about 30-50 KB each) so the PDF stays a reasonable size. Activities are taken in the order given
// (newest first) until maxPhotos is reached; downloads stop at the deadline so the PDF still finishes
// inside Vercel's time limit. A photo that can't be downloaded is skipped (and counted in `failed`).
export type PdfPhotos = { byActivity: Map<number, Buffer[]>; included: number; total: number; failed: number };

export async function photosForPdf(activityIds: number[], maxPhotos: number, deadlineMs: number): Promise<PdfPhotos> {
  const byActivity = new Map<number, Buffer[]>();
  const result: PdfPhotos = { byActivity, included: 0, total: 0, failed: 0 };
  if (activityIds.length === 0) return result;
  const rows: { activity_id: number; public_id: string }[] = await query(
    `SELECT activity_id, public_id FROM activity_photos WHERE activity_id = ANY($1) ORDER BY activity_id, sort_order, id`,
    [activityIds]
  );
  result.total = rows.length;
  if (rows.length === 0) return result;

  // Newest activities first (the order of activityIds), until the cap.
  const byAct = new Map<number, string[]>();
  for (const r of rows) byAct.set(r.activity_id, [...(byAct.get(r.activity_id) ?? []), r.public_id]);
  const wanted: { activityId: number; publicId: string; n: number }[] = [];
  for (const id of activityIds) {
    const ids = byAct.get(id) ?? [];
    if (wanted.length + ids.length > maxPhotos) break; // keep each activity's photos together
    ids.forEach((publicId, n) => wanted.push({ activityId: id, publicId, n }));
  }

  const c = cld();
  const url = (id: string) => c.url(id, {
    type: "authenticated", sign_url: true, secure: true,
    transformation: [{ width: 600, height: 450, crop: "fill", gravity: "auto", quality: 60, fetch_format: "jpg" }],
  });
  const got: (Buffer | null)[] = new Array(wanted.length).fill(null);
  let next = 0;
  const worker = async () => {
    while (next < wanted.length && Date.now() < deadlineMs) {
      const i = next++;
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), Math.max(1000, Math.min(10000, deadlineMs - Date.now())));
        const res = await fetch(url(wanted[i].publicId), { signal: ctrl.signal });
        clearTimeout(timer);
        if (!res.ok) throw new Error(`photo download ${res.status}`);
        got[i] = Buffer.from(await res.arrayBuffer());
      } catch {
        result.failed++;
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(12, wanted.length) }, worker));

  wanted.forEach((w, i) => {
    const b = got[i];
    if (!b) return;
    byActivity.set(w.activityId, [...(byActivity.get(w.activityId) ?? []), b]);
    result.included++;
  });
  if (result.failed > 0) await logError("photosForPdf", new Error(`${result.failed} of ${wanted.length} photos could not be downloaded for the PDF`));
  return result;
}

// For the Excel export: the full-size photo URL for each photo (signed, so it opens directly).
// Note: anyone who has the Excel file can open these links.
export type ExportPhoto = { full: string };

export async function photosForExport(activityIds: number[]): Promise<Map<number, ExportPhoto[]>> {
  const out = new Map<number, ExportPhoto[]>();
  if (activityIds.length === 0) return out;
  const rows: { activity_id: number; public_id: string }[] = await query(
    `SELECT activity_id, public_id FROM activity_photos WHERE activity_id = ANY($1) ORDER BY activity_id, sort_order, id`,
    [activityIds]
  );
  if (rows.length === 0) return out;
  const c = cld();
  const signed = (id: string, t: object) => c.url(id, { type: "authenticated", sign_url: true, secure: true, transformation: [t] });
  for (const r of rows) {
    const list = out.get(r.activity_id) ?? [];
    list.push({ full: signed(r.public_id, { width: 1600, crop: "limit", quality: "auto", fetch_format: "auto" }) });
    out.set(r.activity_id, list);
  }
  return out;
}

export async function deleteFromStorage(publicIds: string[]): Promise<void> {
  const ids = publicIds.filter(isSafeId);
  if (ids.length === 0) return;
  try {
    await cld().api.delete_resources(ids, { type: "authenticated", invalidate: true });
  } catch (e: any) {
    // The database record is what the app shows; a leftover file only costs a little space.
    void logError("photos: Photo delete in Cloudinary", e);
  }
}

// Parses the form's photo list (JSON array of Cloudinary IDs).
export function parsePhotoIds(raw: unknown): string[] {
  if (typeof raw !== "string" || raw.trim() === "") return [];
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? Array.from(new Set(arr.filter((x) => typeof x === "string" && isSafeId(x)))).slice(0, 20) : [];
  } catch {
    return [];
  }
}

// Makes activity_photos match the list the user ended up with:
// - keeps photos already linked to this activity,
// - links new ones only from `uploadFolder` (checked to really exist in Cloudinary),
// - unlinks and deletes the ones the user removed.
// Never throws: a photo problem must not lose the activity itself.
export async function syncActivityPhotos(opts: {
  activityId: number;
  uploadFolder: string;
  wanted: string[];
  userId: number;
}): Promise<{ linked: number; problem?: string }> {
  try {
    const existing: { public_id: string }[] = await query(
      `SELECT public_id FROM activity_photos WHERE activity_id = $1`,
      [opts.activityId]
    );
    const existingIds = new Set(existing.map((r) => r.public_id));
    const keep = opts.wanted.filter((id) => existingIds.has(id));
    const candidates = opts.wanted.filter((id) => !existingIds.has(id) && inFolder(id, opts.uploadFolder));
    const room = Math.max(0, PHOTO_LIMIT - keep.length);
    const toAdd = candidates.slice(0, room);

    const removed = Array.from(existingIds).filter((id) => !opts.wanted.includes(id));
    // Deleting removed files and checking new uploads both wait on Cloudinary; do them at the same time.
    let deleting: Promise<void> = Promise.resolve();
    if (removed.length) {
      await query(`DELETE FROM activity_photos WHERE activity_id = $1 AND public_id = ANY($2)`, [opts.activityId, removed]);
      deleting = deleteFromStorage(removed);
    }

    let problem: string | undefined;
    if (toAdd.length) {
      let found: any[] = [];
      try {
        const res = await cld().api.resources_by_ids(toAdd, { type: "authenticated", resource_type: "image" });
        found = res.resources ?? [];
      } catch (e: any) {
        problem = "Photos could not be checked with the photo service.";
        void logError("photos: Cloudinary resources_by_ids", e);
      }
      const order = opts.wanted;
      for (const r of found) {
        await query(
          `INSERT INTO activity_photos (activity_id, public_id, width, height, bytes, sort_order, uploaded_by, uploaded_by_name)
           VALUES ($1, $2, $3, $4, $5, $6, $7, (SELECT name FROM users WHERE id = $7))
           ON CONFLICT (public_id) DO NOTHING`,
          [opts.activityId, r.public_id, r.width ?? null, r.height ?? null, r.bytes ?? null, order.indexOf(r.public_id), opts.userId]
        );
      }
      // Extra uploads beyond the limit are deleted so they don't sit in storage.
      const dropped = candidates.slice(room);
      if (dropped.length) await deleteFromStorage(dropped);
    }
    // Keep the user's order for photos that stayed.
    for (const id of keep) {
      await query(`UPDATE activity_photos SET sort_order = $1 WHERE activity_id = $2 AND public_id = $3`, [order(id), opts.activityId, id]);
    }
    await Promise.all([deleting, renameActivityPhotos(opts.activityId)]);
    const count: { n: number }[] = await query(`SELECT COUNT(*)::int AS n FROM activity_photos WHERE activity_id = $1`, [opts.activityId]);
    return { linked: count[0]?.n ?? 0, problem };

    function order(id: string) {
      return opts.wanted.indexOf(id);
    }
  } catch (e: any) {
    void logError("photos: syncActivityPhotos", e);
    return { linked: 0, problem: "Photos could not be saved." };
  }
}

// ---------------- Readable names ----------------
// Once an activity is saved, its photos are renamed to
//   saiseva/<Samithi>/<YYYY-MM>/<YYYY-MM-DD>_<Activity-Type>_A<activityId>_<n>
// e.g. saiseva/Pollachi/2026-11/2026-11-08_Eye-Camp_A76_1, and tagged (Samithi, wing, type, date)
// so they can be found in the Cloudinary Media Library. A saved photo downloads with that name.
// (Keep in step with scripts/rename-photos.mjs, which renames photos saved before this existed.)

export function nameSlug(s: string): string {
  const slug = s.normalize("NFKD").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
  return slug || "x";
}

export function readablePhotoId(a: { samithi: string; date: string; type: string; activityId: number }, n: number): string {
  const month = a.date.slice(0, 7);
  return `${ROOT}/${nameSlug(a.samithi)}/${month}/${a.date}_${nameSlug(a.type)}_A${a.activityId}_${n}`;
}

// Never throws: if renaming fails the photo simply keeps its current (working) name.
export async function renameActivityPhotos(activityId: number): Promise<void> {
  try {
    const info: { samithi: string; wing: string; type: string; date: string | null }[] = await query(
      `SELECT s.name AS samithi, w.name AS wing, t.name AS type, to_char(a.activity_date, 'YYYY-MM-DD') AS date
         FROM activities a
         JOIN samithis s ON s.id = a.samithi_id
         JOIN wings w ON w.id = a.wing_id
         JOIN activity_types t ON t.id = a.activity_type_id
        WHERE a.id = $1`,
      [activityId]
    );
    const a = info[0];
    if (!a?.date) return;
    const photos: { id: number; public_id: string }[] = await query(
      `SELECT id, public_id FROM activity_photos WHERE activity_id = $1 ORDER BY sort_order, id`,
      [activityId]
    );
    // A photo keeps its number once it has one (removing _1 leaves _2 as _2), and a new photo takes
    // the next number after the highest. So no photo ever needs another photo's name (fast saves),
    // and a number is never reused for a different picture (no stale copy from the image cache).
    const numberOf = (id: string) => {
      const m = id.match(new RegExp(`_A${activityId}_(\\d+)$`));
      return m ? Number(m[1]) : null;
    };
    const taken = new Set<number>();
    const numbered = photos.map((p) => {
      const n = numberOf(p.public_id);
      if (n && !taken.has(n)) {
        taken.add(n);
        return { ...p, n };
      }
      return { ...p, n: 0 };
    });
    let next = Math.max(0, ...Array.from(taken)) + 1;
    for (const p of numbered) {
      if (p.n) continue;
      p.n = next++;
    }
    const plan = numbered
      .map((p) => ({ ...p, target: readablePhotoId({ samithi: a.samithi, date: a.date as string, type: a.type, activityId }, p.n) }))
      .filter((p) => p.public_id !== p.target);
    if (plan.length === 0) return;

    // Each Cloudinary call takes about a second and the user waits for the save, so all photos
    // are renamed at the same time, with one rename each. Only when photos of this activity swap
    // numbers (a target name is currently used by another of its photos) is a temporary name needed first.
    const c = cld();
    const move = async (rowId: number, from: string, to: string) => {
      await c.uploader.rename(from, to, { type: "authenticated", to_type: "authenticated", overwrite: false });
      await query(`UPDATE activity_photos SET public_id = $1 WHERE id = $2`, [to, rowId]);
      return to;
    };
    const currentNames = new Set(photos.map((p) => p.public_id));
    const swapping = plan.some((p) => currentNames.has(p.target));
    let steps = plan.map((p) => ({ ...p, from: p.public_id }));
    if (swapping) {
      const tmp = await Promise.allSettled(
        steps.map((p) => move(p.id, p.from, `${p.target}_tmp${Math.random().toString(36).slice(2, 8)}`))
      );
      steps = steps
        .map((p, i) => (tmp[i].status === "fulfilled" ? { ...p, from: (tmp[i] as PromiseFulfilledResult<string>).value } : null))
        .filter(Boolean) as typeof steps;
    }
    const tags = [nameSlug(a.samithi), nameSlug(a.wing), nameSlug(a.type), a.date, `A${activityId}`];
    const context = { samithi: a.samithi, wing: a.wing, activity_type: a.type, date: a.date, activity: `A${activityId}` };
    const results = await Promise.allSettled(
      steps.map(async (p) => {
        await move(p.id, p.from, p.target);
        await c.api.update(p.target, { type: "authenticated", tags, context });
      })
    );
    results.forEach((r) => {
      if (r.status === "rejected") void logError("photos: Photo rename/tag", r.reason);
    });
  } catch (e: any) {
    void logError("photos: renameActivityPhotos", e);
  }
}

export type PhotoView = { publicId: string; thumb: string; full: string };

export async function photosForActivity(activityId: number): Promise<PhotoView[]> {
  const rows: { public_id: string }[] = await query(
    `SELECT public_id FROM activity_photos WHERE activity_id = $1 ORDER BY sort_order, id`,
    [activityId]
  );
  if (rows.length === 0) return [];
  try {
    return rows.map((r) => ({ publicId: r.public_id, ...photoUrls(r.public_id) }));
  } catch (e: any) {
    void logError("photos: photoUrls", e);
    return [];
  }
}
