// Numbers for the Statistics pages (operator/admin: /operator/statistics, convenor: /dashboard/statistics).
// One loader for both, so they always count the same way. Only SUBMITTED activities are counted
// (drafts are private to their Samithi); a convenor's page is always limited to their own Samithi.
import { query } from "./db";
import { fyLabel, fyRange, fyStartYear } from "./fiscal";
import { isYMD, todayIST } from "./validate";

export type PeriodKey = "month" | "quarter" | "fy" | "lastfy" | "custom";
export type StatsPeriod = { key: PeriodKey; start: string; end: string; label: string };

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const monthLabel = (ym: string) => `${MONTHS[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;
const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

// Reads ?p=month|quarter|fy|lastfy|custom&start&end into concrete dates (India's date, April–March year).
export function resolvePeriod(p?: string, start?: string, end?: string): StatsPeriod {
  const today = todayIST();
  const fy = fyStartYear(today);
  const [y, m] = today.split("-").map(Number);
  switch (p) {
    case "month": {
      const s = `${y}-${String(m).padStart(2, "0")}-01`;
      return { key: "month", start: s, end: `${s.slice(0, 8)}${lastDay(y, m)}`, label: `This month (${monthLabel(s)})` };
    }
    case "quarter": {
      const q = (["Q1", "Q2", "Q3", "Q4"] as const).map((k) => ({ k, ...fyRange(fy, k, today) })).find((r) => r.start <= today && today <= r.end)!;
      return { key: "quarter", start: q.start, end: q.end, label: `This quarter (${q.k} ${fyLabel(fy)})` };
    }
    case "lastfy": {
      const r = fyRange(fy - 1, "FY", today);
      return { key: "lastfy", ...r, label: `Last year (${fyLabel(fy - 1)})` };
    }
    case "custom": {
      if (isYMD(start) && isYMD(end) && start <= end) return { key: "custom", start, end, label: `${start.split("-").reverse().join("/")} to ${end.split("-").reverse().join("/")}` };
      break; // invalid custom dates: fall back to the default below
    }
  }
  // Default (no ?p, "fy", or anything invalid): this organisation year (April–March).
  const r = fyRange(fy, "FY", today);
  return { key: "fy", ...r, label: `This year (${fyLabel(fy)})` };
}

export type Statistics = {
  totals: { activities: number; male: number; female: number; children: number; beneficiaries: number; maleSevadals: number; femaleSevadals: number; sevadals: number;
            activityHours: number; timedActivities: number; drafts: number };
  byWing: { name: string; activities: number; beneficiaries: number; sevadals: number }[];
  samithis: { id: number; name: string; isDistrict: boolean; activities: number; beneficiaries: number; sevadals: number; monthsReported: number; lastDate: string | null }[];
  monthsInPeriod: number;
  monthly: { month: string; activities: number; beneficiaries: number; sevadals: number }[];
  topTypes: { name: string; category: string; activities: number; beneficiaries: number }[];
  impact: { label: string; total: number; activities: number }[];
  otherNames: { name: string; activities: number }[];
  checks: { key: string; label: string; count: number; examples: { id: number; date: string; samithi: string; type: string }[] }[];
};

const n = (v: unknown) => Number(v ?? 0);

export async function loadStatistics(opts: { start: string; end: string; samithiId?: number | null; wingId?: number | null; includeDrafts?: boolean }): Promise<Statistics> {
  const { start, end } = opts;
  // Shared WHERE for submitted activities in the period (+ optional Samithi / wing).
  const params: unknown[] = [start, end];
  let where = `a.status = 'submitted' AND a.activity_date BETWEEN $1::date AND $2::date`;
  if (opts.samithiId) { params.push(opts.samithiId); where += ` AND a.samithi_id = $${params.length}`; }
  if (opts.wingId) { params.push(opts.wingId); where += ` AND a.wing_id = $${params.length}`; }

  const people = `COALESCE(a.male_participants,0) + COALESCE(a.female_participants,0) + COALESCE(a.children_participants,0)`;
  const sevadals = `COALESCE(a.male_sevadals,0) + COALESCE(a.female_sevadals,0)`;
  // Activity hours = total length of the activities (end - start), only when both are given and end is later.
  const hours = `CASE WHEN a.activity_time IS NOT NULL AND a.end_time IS NOT NULL AND a.end_time > a.activity_time
                      THEN EXTRACT(EPOCH FROM (a.end_time - a.activity_time)) / 3600.0 ELSE 0 END`;

  const [t] = await query(
    `SELECT COUNT(*) activities,
            COALESCE(SUM(a.male_participants),0) male, COALESCE(SUM(a.female_participants),0) female, COALESCE(SUM(a.children_participants),0) children,
            COALESCE(SUM(a.male_sevadals),0) male_s, COALESCE(SUM(a.female_sevadals),0) female_s,
            COALESCE(SUM(${hours}),0) activity_hours,
            COUNT(*) FILTER (WHERE a.activity_time IS NOT NULL AND a.end_time IS NOT NULL AND a.end_time > a.activity_time) timed
       FROM activities a WHERE ${where}`,
    params
  );

  let drafts = 0;
  if (opts.includeDrafts && opts.samithiId) {
    drafts = n((await query(`SELECT COUNT(*) c FROM activities WHERE status = 'draft' AND samithi_id = $1`, [opts.samithiId]))[0]?.c);
  }

  const byWing = await query(
    `SELECT w.name, COUNT(a.id) activities, COALESCE(SUM(${people}),0) beneficiaries, COALESCE(SUM(${sevadals}),0) sevadals
       FROM wings w LEFT JOIN activities a ON a.wing_id = w.id AND ${where}
      WHERE w.is_active
      GROUP BY w.id, w.name, w.sort_order ORDER BY w.sort_order, w.name`,
    params
  );

  // Months the period covers up to today (for "months reported: 7 of 9").
  const today = todayIST();
  const lastCounted = end < today ? end : today;
  if (!isYMD(start) || !isYMD(end) || !isYMD(lastCounted)) throw new Error("loadStatistics: invalid dates"); // also guards the date used inside SQL below
  const [mc] = await query(
    `SELECT CASE WHEN $1::date > $2::date THEN 0 ELSE
              (EXTRACT(YEAR FROM age(date_trunc('month', $2::date), date_trunc('month', $1::date))) * 12
               + EXTRACT(MONTH FROM age(date_trunc('month', $2::date), date_trunc('month', $1::date))) + 1) END AS months`,
    [start, lastCounted]
  );

  const samithis = opts.samithiId ? [] : await query(
    `SELECT s.id, s.name, s.is_district,
            COUNT(a.id) activities, COALESCE(SUM(${people}),0) beneficiaries, COALESCE(SUM(${sevadals}),0) sevadals,
            COUNT(DISTINCT to_char(a.activity_date, 'YYYY-MM')) months_reported,
            to_char(MAX(a.activity_date), 'YYYY-MM-DD') last_date
       FROM samithis s LEFT JOIN activities a ON a.samithi_id = s.id AND ${where}
      WHERE s.is_active OR EXISTS (SELECT 1 FROM activities x WHERE x.samithi_id = s.id AND x.status = 'submitted' AND x.activity_date BETWEEN $1::date AND $2::date)
      GROUP BY s.id, s.name, s.is_district
      ORDER BY s.is_district DESC, COUNT(a.id) DESC, s.name`,
    params
  );

  // Month by month: only months that have started (no "No activity" for months still to come).
  const monthly = lastCounted < start ? [] : await query(
    `WITH months AS (SELECT to_char(m, 'YYYY-MM') ym FROM generate_series(date_trunc('month', $1::date), date_trunc('month', LEAST($2::date, '${lastCounted}'::date)), interval '1 month') m)
     SELECT months.ym AS month, COUNT(a.id) activities, COALESCE(SUM(${people}),0) beneficiaries, COALESCE(SUM(${sevadals}),0) sevadals
       FROM months LEFT JOIN activities a ON to_char(a.activity_date, 'YYYY-MM') = months.ym AND ${where}
      GROUP BY months.ym ORDER BY months.ym`,
    params
  );

  const topTypes = await query(
    `SELECT t.name, c.name category, COUNT(*) activities, COALESCE(SUM(${people}),0) beneficiaries
       FROM activities a JOIN activity_types t ON t.id = a.activity_type_id JOIN categories c ON c.id = a.category_id
      WHERE ${where}
      GROUP BY t.id, t.name, c.name ORDER BY COUNT(*) DESC, t.name LIMIT 10`,
    params
  );

  // "Service impact": totals of every NUMBER extra field (lab tests, ECGs, eye tests, ...).
  const impact = await query(
    `WITH nums AS (
       SELECT DISTINCT ON (field_key) field_key, label FROM field_definitions WHERE field_type = 'number' ORDER BY field_key, is_active DESC, id
     )
     SELECT nums.label, SUM((kv.value)::numeric) total, COUNT(*) activities
       FROM activities a CROSS JOIN LATERAL jsonb_each_text(a.custom_fields) kv
       JOIN nums ON nums.field_key = kv.key
      WHERE ${where} AND kv.value ~ '^[0-9]+(\\.[0-9]+)?$'
      GROUP BY nums.label HAVING SUM((kv.value)::numeric) > 0 ORDER BY nums.label`,
    params
  );

  // Names typed under the "Other" category, to see what should become a proper category.
  const otherNames = await query(
    `SELECT MIN(trim(a.custom_fields->>'other_category_name')) AS name, COUNT(*) activities
       FROM activities a WHERE ${where} AND COALESCE(trim(a.custom_fields->>'other_category_name'), '') <> ''
      GROUP BY lower(trim(a.custom_fields->>'other_category_name')) ORDER BY COUNT(*) DESC, 1 LIMIT 30`,
    params
  );

  // Data checks: things that are usually a mistake or missing.
  const check = async (key: string, label: string, cond: string) => {
    const rows = await query(
      `SELECT a.id, to_char(a.activity_date, 'YYYY-MM-DD') date, s.name samithi, t.name type, COUNT(*) OVER () total
         FROM activities a JOIN samithis s ON s.id = a.samithi_id JOIN activity_types t ON t.id = a.activity_type_id
        WHERE ${where} AND ${cond}
        ORDER BY a.activity_date DESC, a.id DESC LIMIT 10`,
      params
    );
    return { key, label, count: n(rows[0]?.total), examples: rows.map((r: any) => ({ id: r.id, date: r.date, samithi: r.samithi, type: r.type })) };
  };
  const checks = [
    await check("zero", "No beneficiaries entered (all counts 0)", `(${people}) = 0`),
    await check("nophotos", "No photos", `NOT EXISTS (SELECT 1 FROM activity_photos p WHERE p.activity_id = a.id)`),
    await check("notime", "No start and end time (activity hours can't be counted)", `(a.activity_time IS NULL OR a.end_time IS NULL)`),
  ];

  const male = n(t.male), female = n(t.female), children = n(t.children), ms = n(t.male_s), fs = n(t.female_s);
  return {
    totals: { activities: n(t.activities), male, female, children, beneficiaries: male + female + children, maleSevadals: ms, femaleSevadals: fs, sevadals: ms + fs,
              activityHours: Math.round(n(t.activity_hours) * 10) / 10, timedActivities: n(t.timed), drafts },
    byWing: byWing.map((w: any) => ({ name: w.name, activities: n(w.activities), beneficiaries: n(w.beneficiaries), sevadals: n(w.sevadals) })),
    samithis: samithis.map((s: any) => ({ id: s.id, name: s.name, isDistrict: s.is_district, activities: n(s.activities), beneficiaries: n(s.beneficiaries),
                                          sevadals: n(s.sevadals), monthsReported: n(s.months_reported), lastDate: s.last_date })),
    monthsInPeriod: n(mc?.months),
    monthly: monthly.map((m: any) => ({ month: m.month, activities: n(m.activities), beneficiaries: n(m.beneficiaries), sevadals: n(m.sevadals) })),
    topTypes: topTypes.map((r: any) => ({ name: r.name, category: r.category, activities: n(r.activities), beneficiaries: n(r.beneficiaries) })),
    impact: impact.map((r: any) => ({ label: r.label, total: Math.round(n(r.total)), activities: n(r.activities) })),
    otherNames: otherNames.map((r: any) => ({ name: r.name, activities: n(r.activities) })),
    checks,
  };
}
