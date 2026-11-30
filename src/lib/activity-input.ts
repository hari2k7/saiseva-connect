import { query } from "./db";
import { isHHMM, isYMD, optText, toCount, todayIST } from "./validate";

// One parser for activity data, used by the online save (FormData) and the offline sync (JSON),
// so both paths accept and reject exactly the same things.

export type ActivityInput = {
  wingId: number;
  categoryId: number;
  activityTypeId: number;
  activityDate: string;
  activityTime: string | null; // start time (column activity_time)
  endTime: string | null;
  locationName: string;
  locationMapLink: string | null;
  maleParticipants: number;
  femaleParticipants: number;
  childrenParticipants: number;
  maleSevadals: number;
  femaleSevadals: number;
  remarks: string | null;
  customFields: Record<string, string | number>;
};

export type ParseResult =
  | { ok: true; value: ActivityInput }
  | { ok: false; error: string; futureDate?: boolean };

const posInt = (v: unknown) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
};

export async function parseActivityInput(get: (key: string) => unknown, keys: string[]): Promise<ParseResult> {
  const wingId = posInt(get("wing_id"));
  const categoryId = posInt(get("category_id"));
  const activityTypeId = posInt(get("activity_type_id"));
  if (!wingId || !categoryId || !activityTypeId) {
    return { ok: false, error: "Please choose a wing, category and activity type." };
  }

  const activityDate = String(get("activity_date") ?? "").trim();
  if (!isYMD(activityDate)) return { ok: false, error: "Please enter a valid activity date." };
  if (activityDate > todayIST()) {
    return { ok: false, error: "The activity date cannot be in the future.", futureDate: true };
  }

  const rawTime = String(get("activity_time") ?? "").trim();
  if (rawTime && !isHHMM(rawTime)) return { ok: false, error: "Please enter a valid start time." };
  const rawEnd = String(get("end_time") ?? "").trim();
  if (rawEnd && !isHHMM(rawEnd)) return { ok: false, error: "Please enter a valid end time." };
  if (rawEnd && !rawTime) return { ok: false, error: "Please enter the start time too." };
  if (rawEnd && rawTime && rawEnd.slice(0, 5) <= rawTime.slice(0, 5)) {
    return { ok: false, error: "The end time must be after the start time." };
  }

  const locationName = optText(get("location_name"), 200);
  if (!locationName) return { ok: false, error: "Please enter the location name." };

  let locationMapLink = optText(get("location_map_link"), 1000);
  if (locationMapLink && !/^https?:\/\//i.test(locationMapLink)) {
    return { ok: false, error: "The map link must start with http:// or https://." };
  }

  const counts = {
    maleParticipants: toCount(get("male_participants")),
    femaleParticipants: toCount(get("female_participants")),
    childrenParticipants: toCount(get("children_participants")),
    maleSevadals: toCount(get("male_sevadals")),
    femaleSevadals: toCount(get("female_sevadals")),
  };
  if (Object.values(counts).some((n) => n === null)) {
    return { ok: false, error: "Beneficiary and sevadal counts must be whole numbers from 0 to 100,000." };
  }

  const customFields: Record<string, string | number> = {};
  for (const key of keys) {
    if (!key.startsWith("custom_")) continue;
    const fieldKey = key.slice("custom_".length);
    if (!/^[a-z0-9_]{1,60}$/.test(fieldKey)) continue;
    const value = String(get(key) ?? "").trim();
    if (value === "") continue;
    if (Object.keys(customFields).length >= 50) break;
    customFields[fieldKey] = /^\d+(\.\d+)?$/.test(value) && value.length < 16 ? Number(value) : value.slice(0, 2000);
  }

  // The three choices must belong together (a tampered or stale form could mix them up).
  const ok = await query(
    `SELECT 1
       FROM activity_types t
       JOIN categories c ON c.id = t.category_id
      WHERE t.id = $1 AND c.id = $2 AND c.wing_id = $3`,
    [activityTypeId, categoryId, wingId]
  );
  if (ok.length === 0) return { ok: false, error: "The selected category or activity type is not valid. Please choose again." };

  // Keep only extra fields that are defined for this category / activity type (or for all), so a tampered
  // request can't store made-up keys. Hidden (inactive) fields still count: editing an old activity keeps them.
  // Required fields that are active must be filled (the form checks too; this also covers offline entries).
  const defined = await query<{ field_key: string; field_type: string; label: string; is_required: boolean; is_active: boolean }>(
    `SELECT field_key, field_type, label, is_required, is_active FROM field_definitions
      WHERE scope = 'global'
         OR (scope = 'category' AND category_id = $1)
         OR (scope = 'activity_type' AND activity_type_id = $2)`,
    [categoryId, activityTypeId]
  );
  const typeOf = new Map(defined.map((d) => [d.field_key, d.field_type]));
  for (const k of Object.keys(customFields)) {
    if (!typeOf.has(k)) { delete customFields[k]; continue; }
    if (typeOf.get(k) === "list") {
      // A list of names (e.g. Doctor Names): one per line, trimmed, at most 30 names of 100 characters.
      const names = String(get(`custom_${k}`) ?? "").split(/\r?\n/).map((n) => n.trim().slice(0, 100)).filter(Boolean).slice(0, 30);
      if (names.length) customFields[k] = names.join("\n");
      else delete customFields[k];
    }
  }
  const missing = defined.find((d) => d.is_required && d.is_active && !(d.field_key in customFields));
  if (missing) return { ok: false, error: `Please fill in "${missing.label}".` };

  return {
    ok: true,
    value: {
      wingId,
      categoryId,
      activityTypeId,
      activityDate,
      activityTime: rawTime || null,
      endTime: rawEnd || null,
      locationName,
      locationMapLink,
      ...(counts as { [K in keyof typeof counts]: number }),
      remarks: optText(get("remarks"), 5000),
      customFields,
    },
  };
}
