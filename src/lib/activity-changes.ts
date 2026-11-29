// What changed when a submitted activity is corrected, in words people can read
// ("Location: Town Hall -> Community Hall"). Used for the audit log.
import { query } from "./db";
import { FIELD_LABELS } from "./labels";
import { formatDate } from "./format";

export type ActivitySnapshot = {
  samithi_id: number;
  status: "draft" | "submitted";
  wing: string;
  category: string;
  type: string;
  date: string | null;
  time: string | null;
  end_time: string | null;
  location: string | null;
  map_link: string | null;
  male_participants: number;
  female_participants: number;
  children_participants: number;
  male_sevadals: number;
  female_sevadals: number;
  remarks: string | null;
  custom_fields: Record<string, unknown>;
};

export async function loadSnapshot(id: number): Promise<ActivitySnapshot | null> {
  const rows = await query<ActivitySnapshot>(
    `SELECT a.samithi_id, a.status,
            w.name AS wing, c.name AS category, t.name AS type,
            to_char(a.activity_date, 'YYYY-MM-DD') AS date,
            to_char(a.activity_time, 'HH24:MI') AS time,
            to_char(a.end_time, 'HH24:MI') AS end_time,
            a.location_name AS location, a.location_map_link AS map_link,
            COALESCE(a.male_participants, 0) AS male_participants,
            COALESCE(a.female_participants, 0) AS female_participants,
            COALESCE(a.children_participants, 0) AS children_participants,
            COALESCE(a.male_sevadals, 0) AS male_sevadals,
            COALESCE(a.female_sevadals, 0) AS female_sevadals,
            a.remarks, a.custom_fields
       FROM activities a
       JOIN wings w ON w.id = a.wing_id
       JOIN categories c ON c.id = a.category_id
       JOIN activity_types t ON t.id = a.activity_type_id
      WHERE a.id = $1`,
    [id]
  );
  return rows[0] ?? null;
}

const show = (v: unknown) => (v === null || v === undefined || v === "" ? "(empty)" : String(v));

export async function diffSnapshots(
  before: ActivitySnapshot,
  after: ActivitySnapshot
): Promise<{ field: string; from: string; to: string }[]> {
  const out: { field: string; from: string; to: string }[] = [];
  const cmp = (field: string, a: unknown, b: unknown) => {
    if (show(a) !== show(b)) out.push({ field, from: show(a), to: show(b) });
  };
  cmp("Wing", before.wing, after.wing);
  cmp("Category", before.category, after.category);
  cmp("Activity Type", before.type, after.type);
  cmp("Date", before.date ? formatDate(before.date) : null, after.date ? formatDate(after.date) : null);
  cmp("Start Time", before.time, after.time);
  cmp("End Time", before.end_time, after.end_time);
  cmp("Location", before.location, after.location);
  cmp("Map Link", before.map_link, after.map_link);
  cmp(FIELD_LABELS.male_participants, before.male_participants, after.male_participants);
  cmp(FIELD_LABELS.female_participants, before.female_participants, after.female_participants);
  cmp(FIELD_LABELS.children_participants, before.children_participants, after.children_participants);
  cmp(FIELD_LABELS.male_sevadals, before.male_sevadals, after.male_sevadals);
  cmp(FIELD_LABELS.female_sevadals, before.female_sevadals, after.female_sevadals);
  cmp("Remarks", before.remarks, after.remarks);

  const keys = Array.from(new Set([...Object.keys(before.custom_fields || {}), ...Object.keys(after.custom_fields || {})]));
  if (keys.length) {
    const labels = await query<{ field_key: string; label: string }>(
      `SELECT DISTINCT ON (field_key) field_key, label FROM field_definitions WHERE field_key = ANY($1) ORDER BY field_key, id`,
      [keys]
    );
    const labelOf = (k: string) => labels.find((l) => l.field_key === k)?.label ?? k;
    for (const k of keys) cmp(labelOf(k), before.custom_fields?.[k], after.custom_fields?.[k]);
  }
  return out;
}
