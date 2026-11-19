"use server";

import { redirect } from "next/navigation";
import { login, logout, requireSession } from "@/lib/auth";
import { query } from "@/lib/db";
import { revalidatePath } from "next/cache";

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
    console.error("loginAction error:", error);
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
  try {
    const session = await requireSession();

    if (session.role !== "convenor" || !session.samithi_id) {
      return { success: false, error: "Only Convenors with an assigned Samithi can submit activities" };
    }

    const rawId = formData.get("id");
    const id = rawId ? Number(rawId) : null;
    const wingId = Number(formData.get("wing_id"));
    const categoryId = Number(formData.get("category_id"));
    const activityTypeId = Number(formData.get("activity_type_id"));
    
    if (rawId && isNaN(id as number)) return { success: false, error: "Invalid activity ID" };
    if (isNaN(wingId) || isNaN(categoryId) || isNaN(activityTypeId)) {
      return { success: false, error: "Invalid taxonomy input" };
    }
    
    const maleParticipants = Number(formData.get("male_participants") || 0);
    const femaleParticipants = Number(formData.get("female_participants") || 0);
    const childrenParticipants = Number(formData.get("children_participants") || 0);
    const maleSevadals = Number(formData.get("male_sevadals") || 0);
    const femaleSevadals = Number(formData.get("female_sevadals") || 0);

    if (isNaN(maleParticipants) || isNaN(femaleParticipants) || isNaN(childrenParticipants) || isNaN(maleSevadals) || isNaN(femaleSevadals)) {
      return { success: false, error: "Invalid participant or sevadal count" };
    }
    
    const activityDateStr = formData.get("activity_date") as string || null;
    
    // Extract custom fields
    const customFields: Record<string, string | number> = {};
    for (const [key, value] of Array.from(formData.entries())) {
      if (key.startsWith('custom_') && typeof value === 'string' && value.trim() !== '') {
        const fieldKey = key.replace('custom_', '');
        // Try to parse as number if it's numeric
        const numVal = Number(value);
        if (!isNaN(numVal) && value.trim() !== '') {
          customFields[fieldKey] = numVal;
        } else {
          customFields[fieldKey] = value;
        }
      }
    }
    
    if (activityDateStr) {
      const todayIST = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
      if (activityDateStr > todayIST) {
        redirect(`/activities/new${id ? `?edit=${id}&` : '?'}error=future_date`);
      }
    }

    let activityIdToLog = id;

    if (id) {
      // Update existing draft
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

      await query(
        `UPDATE activities SET
           wing_id = $1, category_id = $2, activity_type_id = $3, status = $4,
           activity_date = $5, activity_time = $6, location_name = $7, location_map_link = $8,
           male_participants = $9, female_participants = $10, children_participants = $11,
           male_sevadals = $12, female_sevadals = $13, remarks = $14, submitted_at = $15, custom_fields = $16,
           submitted_by_name = (SELECT name FROM users WHERE id = $18)
         WHERE id = $17`,
        [
          wingId,
          categoryId,
          activityTypeId,
          status,
          activityDateStr,
          formData.get("activity_time") || null,
          formData.get("location_name") || null,
          formData.get("location_map_link") || null,
          maleParticipants,
          femaleParticipants,
          childrenParticipants,
          maleSevadals,
          femaleSevadals,
          formData.get("remarks") || null,
          status === "submitted" ? new Date() : null,
          JSON.stringify(customFields),
          id,
          session.id
        ]
      );
    } else {
      // Insert new activity
      const insertRes = await query(
        `INSERT INTO activities (
           samithi_id, wing_id, category_id, activity_type_id, submitted_by, status,
           activity_date, activity_time, location_name, location_map_link,
           male_participants, female_participants, children_participants,
           male_sevadals, female_sevadals, remarks, submitted_at, custom_fields, submitted_by_name
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,
                   (SELECT name FROM users WHERE id = $5)) RETURNING id`,
        [
          session.samithi_id,
          wingId,
          categoryId,
          activityTypeId,
          session.id,
          status,
          activityDateStr,
          formData.get("activity_time") || null,
          formData.get("location_name") || null,
          formData.get("location_map_link") || null,
          maleParticipants,
          femaleParticipants,
          childrenParticipants,
          maleSevadals,
          femaleSevadals,
          formData.get("remarks") || null,
          status === "submitted" ? new Date() : null,
          JSON.stringify(customFields)
        ]
      );
      activityIdToLog = insertRes[0].id;
    }

    await query(
      `INSERT INTO audit_log (entity_type, entity_id, action, changed_by, changed_by_name)
       VALUES ('activity', $1, $2, $3, (SELECT name FROM users WHERE id = $3))`,
      [activityIdToLog, status === "submitted" ? "submitted" : "saved_draft", session.id]
    );

  } catch (error: any) {
    if (error?.digest?.startsWith('NEXT_REDIRECT')) {
      throw error;
    }
    console.error("saveActivityAction error:", error);
    return { success: false, error: "A server error occurred while saving the activity. Please try again." };
  }

  revalidatePath("/activities");
  redirect("/activities");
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

    // Delete the row
    await query(`DELETE FROM activities WHERE id = $1`, [id]);
  } catch (error: any) {
    if (error?.digest?.startsWith('NEXT_REDIRECT')) {
      throw error;
    }
    console.error("deleteActivityAction error:", error);
    return { success: false, error: "A server error occurred while deleting the activity. Please try again." };
  }

  revalidatePath("/activities");
  redirect("/activities");
}
