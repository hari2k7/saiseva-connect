"use server";

import { redirect } from "next/navigation";
import { login, logout, requireSession } from "@/lib/auth";
import { query } from "@/lib/db";
import { parseActivityInput } from "@/lib/activity-input";
import { ActivitySnapshot, diffSnapshots, loadSnapshot } from "@/lib/activity-changes";
import { deleteFromStorage, isRef, parsePhotoIds, photoFolder, syncActivityPhotos } from "@/lib/photos";
import { revalidatePath } from "next/cache";
import { logError } from "@/lib/errors";

export async function loginAction(formData: FormData) {
  const userId = Number(formData.get("user_id"));
  const password = String(formData.get("password") ?? "").trim();

  if (!Number.isInteger(userId) || userId <= 0 || password === "") {
    redirect("/?error=invalid");
  }

  let user;
  try {
    user = await login(userId, password);
  } catch (error) {
    await logError("loginAction", error);
    redirect("/?error=server");
  }
  if (!user) {
    redirect(`/?error=invalid&account=${userId}`);
  }

  if (user.role === "convenor") {
    redirect("/dashboard");
  } else {
    redirect("/operator");
  }
}

export async function logoutAction() {
  logout();
  redirect("/");
}

export async function saveActivityAction(status: "draft" | "submitted", formData: FormData) {
  let listPath = "/activities"; // where to go after saving
  try {
    const session = await requireSession();

    // Convenors save for their own Samithi. The operator can also add (submit) a new activity
    // for any active Samithi, chosen in the form; operators never create drafts or edit here.
    const isOperator = session.role === "operator";
    if (!isOperator && (session.role !== "convenor" || !session.samithi_id)) {
      return { success: false, error: "Only Convenors with an assigned Samithi can submit activities" };
    }

    const rawId = formData.get("id");
    const id = rawId ? Number(rawId) : null;
    if (rawId && (!Number.isInteger(id) || (id as number) <= 0)) return { success: false, error: "Invalid activity ID" };

    let samithiId: number;
    if (isOperator) {
      if (rawId) return { success: false, error: "Operators can only add new activities. The Samithi can correct its own activities." };
      if (status !== "submitted") return { success: false, error: "Operators can only submit activities, not save drafts." };
      const chosen = Number(formData.get("samithi_id"));
      const valid = Number.isInteger(chosen) && chosen > 0 && chosen <= 2147483647
        ? await query(`SELECT 1 FROM samithis WHERE id = $1 AND is_active = TRUE`, [chosen])
        : [];
      if (valid.length === 0) return { success: false, error: "Please choose the Samithi this activity belongs to." };
      samithiId = chosen;
    } else {
      samithiId = session.samithi_id as number;
    }
    const formPath = isOperator ? "/operator/activities/new" : "/activities/new";
    if (isOperator) listPath = "/operator/activities";

    const parsed = await parseActivityInput((k) => formData.get(k), Array.from(formData.keys()));
    if (!parsed.ok) {
      if (parsed.futureDate) redirect(`${formPath}${id ? `?edit=${id}&` : "?"}error=future_date`);
      return { success: false, error: parsed.error };
    }
    const a = parsed.value;
    const fields = [
      a.wingId, a.categoryId, a.activityTypeId, status,
      a.activityDate, a.activityTime, a.locationName, a.locationMapLink,
      a.maleParticipants, a.femaleParticipants, a.childrenParticipants,
      a.maleSevadals, a.femaleSevadals, a.remarks,
      status === "submitted" ? new Date() : null,
      JSON.stringify(a.customFields),
    ];

    let activityIdToLog = id;
    let editedSubmitted: { before: ActivitySnapshot; photosBefore: number } | null = null;

    if (id) {
      // Update an existing activity of this Samithi: a draft, or a submitted one being corrected.
      const before = await loadSnapshot(id);
      if (!before) {
        redirect("/activities?error=not_found");
      }
      if (before.samithi_id !== samithiId) {
        redirect("/activities?error=unauthorized");
      }

      if (before.status === "submitted") {
        // Correcting a submitted activity: it stays submitted (never back to a hidden draft),
        // keeps its original submission time and submitter, and every change is recorded.
        const updated = await query(
          `UPDATE activities SET
             wing_id = $1, category_id = $2, activity_type_id = $3,
             activity_date = $4, activity_time = $5, location_name = $6, location_map_link = $7,
             male_participants = $8, female_participants = $9, children_participants = $10,
             male_sevadals = $11, female_sevadals = $12, remarks = $13, custom_fields = $14,
             end_time = $17, updated_at = now()
           WHERE id = $15 AND samithi_id = $16 AND status = 'submitted'
           RETURNING id`,
          [
            a.wingId, a.categoryId, a.activityTypeId,
            a.activityDate, a.activityTime, a.locationName, a.locationMapLink,
            a.maleParticipants, a.femaleParticipants, a.childrenParticipants,
            a.maleSevadals, a.femaleSevadals, a.remarks, JSON.stringify(a.customFields),
            id, samithiId, a.endTime,
          ]
        );
        if (updated.length === 0) redirect("/activities?error=not_found");
        const photoCount = await query(`SELECT COUNT(*)::int AS n FROM activity_photos WHERE activity_id = $1`, [id]);
        editedSubmitted = { before, photosBefore: photoCount[0]?.n ?? 0 };
      } else {
        // Re-check owner and draft status in the UPDATE itself, so a double tap or a
        // second tab can't change an activity that was submitted a moment ago.
        const updated = await query(
          `UPDATE activities SET
             wing_id = $1, category_id = $2, activity_type_id = $3, status = $4,
             activity_date = $5, activity_time = $6, location_name = $7, location_map_link = $8,
             male_participants = $9, female_participants = $10, children_participants = $11,
             male_sevadals = $12, female_sevadals = $13, remarks = $14, submitted_at = $15, custom_fields = $16,
             submitted_by_name = (SELECT name FROM users WHERE id = $18), end_time = $20, updated_at = now()
           WHERE id = $17 AND samithi_id = $19 AND status = 'draft'
           RETURNING id`,
          [...fields, id, session.id, samithiId, a.endTime]
        );
        if (updated.length === 0) redirect("/activities?error=not_found");
      }
    } else {
      // Insert new activity. client_ref (one random ID per form entry) makes a repeated
      // submit of the same entry a no-op instead of a duplicate.
      const rawRef = formData.get("client_ref");
      const clientRef = typeof rawRef === "string" && /^[A-Za-z0-9-]{8,64}$/.test(rawRef) ? rawRef : null;

      // Duplicate warning: the same Samithi already has an activity of this type on this date
      // (e.g. two people entered the same camp). The form asks "Save anyway?" and sends
      // confirm_duplicate=1 to go ahead. A retry of this same entry (same client_ref) is not a duplicate.
      if (formData.get("confirm_duplicate") !== "1") {
        const dups = await query(
          `SELECT a.location_name, a.status, COALESCE(a.submitted_by_name, u.name) AS by_name
             FROM activities a LEFT JOIN users u ON u.id = a.submitted_by
            WHERE a.samithi_id = $1 AND a.activity_date = $2::date AND a.activity_type_id = $3
              AND a.client_ref IS DISTINCT FROM $4
            ORDER BY a.id DESC LIMIT 3`,
          [samithiId, a.activityDate, a.activityTypeId, clientRef]
        );
        if (dups.length > 0) {
          return {
            success: false,
            error: "",
            duplicate: dups.map((d: any) => ({ location: d.location_name ?? "", status: d.status, by: d.by_name ?? "" })),
          };
        }
      }
      const insertRes = await query(
        `INSERT INTO activities (
           wing_id, category_id, activity_type_id, status,
           activity_date, activity_time, location_name, location_map_link,
           male_participants, female_participants, children_participants,
           male_sevadals, female_sevadals, remarks, submitted_at, custom_fields,
           samithi_id, submitted_by, submitted_by_name, client_ref, end_time
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,
                   (SELECT name FROM users WHERE id = $18), $19, $20)
         ON CONFLICT (client_ref) WHERE client_ref IS NOT NULL DO NOTHING
         RETURNING id`,
        [...fields, samithiId, session.id, clientRef, a.endTime]
      );
      if (insertRes.length === 0) {
        // Already saved by an earlier attempt of this same entry.
        revalidatePath(listPath);
        redirect(listPath);
      }
      activityIdToLog = insertRes[0].id;
    }

    // Photos: only when the form sent a photo list (an older cached form without the photo
    // picker must not wipe a draft's photos). New photos may only come from this entry's folder.
    if (formData.has("photo_ids")) {
      const rawRef = formData.get("client_ref");
      const uploadFolder = id
        ? photoFolder(samithiId, `act-${id}`)
        : isRef(rawRef)
          ? photoFolder(samithiId, rawRef)
          : "";
      await syncActivityPhotos({
        activityId: activityIdToLog as number,
        uploadFolder,
        wanted: parsePhotoIds(formData.get("photo_ids")),
        userId: session.id,
      });
    }

    if (editedSubmitted) {
      // One audit row per changed field ("Location: Town Hall -> Community Hall").
      const after = await loadSnapshot(activityIdToLog as number);
      const photoCount = await query(`SELECT COUNT(*)::int AS n FROM activity_photos WHERE activity_id = $1`, [activityIdToLog]);
      const changes = after ? await diffSnapshots(editedSubmitted.before, after) : [];
      if (editedSubmitted.photosBefore !== (photoCount[0]?.n ?? 0)) {
        changes.push({ field: "Photos", from: String(editedSubmitted.photosBefore), to: String(photoCount[0]?.n ?? 0) });
      }
      for (const c of changes) {
        await query(
          `INSERT INTO audit_log (entity_type, entity_id, action, changed_by, changed_by_name, field_name, old_value, new_value)
           VALUES ('activity', $1, 'edited', $2, (SELECT name FROM users WHERE id = $2), $3, $4, $5)`,
          [activityIdToLog, session.id, c.field, c.from, c.to]
        );
      }
    } else {
      await query(
        `INSERT INTO audit_log (entity_type, entity_id, action, changed_by, changed_by_name)
         VALUES ('activity', $1, $2, $3, (SELECT name FROM users WHERE id = $3))`,
        [activityIdToLog, status === "submitted" ? "submitted" : "saved_draft", session.id]
      );
    }

  } catch (error: any) {
    if (error?.digest?.startsWith('NEXT_REDIRECT')) {
      throw error;
    }
    await logError("saveActivityAction", error);
    return { success: false, error: "A server error occurred while saving the activity. Please try again." };
  }

  revalidatePath(listPath);
  redirect(listPath);
}

export async function deleteActivityAction(id: number) {
  try {
    const session = await requireSession();

    if (session.role !== "convenor" || !session.samithi_id) {
      return { success: false, error: "Only Convenors with an assigned Samithi can delete activities" };
    }

    if (isNaN(id)) {
      return { success: false, error: "Invalid ID" };
    }

    const res = await query(`SELECT samithi_id, status FROM activities WHERE id = $1`, [id]);
    if (res.length === 0) {
      redirect("/activities?error=not_found");
    }
    const existing = res[0];
    
    if (existing.samithi_id !== session.samithi_id) {
      redirect("/activities?error=unauthorized");
    }
    if (existing.status !== "draft") {
      redirect("/activities?error=not_a_draft");
    }

    // Log the deletion in audit_log BEFORE removing the row
    await query(
      `INSERT INTO audit_log (entity_type, entity_id, action, changed_by, changed_by_name)
       VALUES ('activity', $1, 'draft_deleted', $2, (SELECT name FROM users WHERE id = $2))`,
      [id, session.id]
    );

    // Delete the row (its activity_photos rows go with it), then the photo files.
    const photoRows: { public_id: string }[] = await query(
      `SELECT public_id FROM activity_photos WHERE activity_id = $1`,
      [id]
    );
    await query(`DELETE FROM activities WHERE id = $1 AND samithi_id = $2 AND status = 'draft'`, [id, session.samithi_id]);
    await deleteFromStorage(photoRows.map((r) => r.public_id));
  } catch (error: any) {
    if (error?.digest?.startsWith('NEXT_REDIRECT')) {
      throw error;
    }
    await logError("deleteActivityAction", error);
    return { success: false, error: "A server error occurred while deleting the activity. Please try again." };
  }

  revalidatePath("/activities");
  redirect("/activities");
}
