"use server";

import { redirect } from "next/navigation";
import { login, logout, requireSession } from "@/lib/auth";
import { query } from "@/lib/db";
import { revalidatePath } from "next/cache";

export async function loginAction(formData: FormData) {
  const username = String(formData.get("username") ?? "");
  const password = String(formData.get("password") ?? "");

  const user = await login(username, password);
  if (!user) {
    redirect("/?error=invalid");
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
  const session = requireSession();

  if (session.role !== "convenor" || !session.samithi_id) {
    throw new Error("Only Convenors with an assigned Samithi can submit activities");
  }

  const id = formData.get("id") ? Number(formData.get("id")) : null;
  const wingId = Number(formData.get("wing_id"));
  const categoryId = Number(formData.get("category_id"));
  const activityTypeId = Number(formData.get("activity_type_id"));
  
  const activityDateStr = formData.get("activity_date") as string || null;
  
  if (activityDateStr) {
    const activityDate = new Date(activityDateStr);
    const today = new Date();
    today.setHours(0, 0, 0, 0); // Normalize to start of day for accurate date comparison
    if (activityDate > today) {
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
         male_sevadals = $12, female_sevadals = $13, remarks = $14, submitted_at = $15
       WHERE id = $16`,
      [
        wingId,
        categoryId,
        activityTypeId,
        status,
        activityDateStr,
        formData.get("activity_time") || null,
        formData.get("location_name") || null,
        formData.get("location_map_link") || null,
        Number(formData.get("male_participants") || 0),
        Number(formData.get("female_participants") || 0),
        Number(formData.get("children_participants") || 0),
        Number(formData.get("male_sevadals") || 0),
        Number(formData.get("female_sevadals") || 0),
        formData.get("remarks") || null,
        status === "submitted" ? new Date() : null,
        id
      ]
    );
  } else {
    // Insert new activity
    const insertRes = await query(
      `INSERT INTO activities (
         samithi_id, wing_id, category_id, activity_type_id, submitted_by, status,
         activity_date, activity_time, location_name, location_map_link,
         male_participants, female_participants, children_participants,
         male_sevadals, female_sevadals, remarks, submitted_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17) RETURNING id`,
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
        Number(formData.get("male_participants") || 0),
        Number(formData.get("female_participants") || 0),
        Number(formData.get("children_participants") || 0),
        Number(formData.get("male_sevadals") || 0),
        Number(formData.get("female_sevadals") || 0),
        formData.get("remarks") || null,
        status === "submitted" ? new Date() : null,
      ]
    );
    activityIdToLog = insertRes[0].id;
  }

  await query(
    `INSERT INTO audit_log (entity_type, entity_id, action, changed_by)
     VALUES ('activity', $1, $2, $3)`,
    [activityIdToLog, status === "submitted" ? "submitted" : "saved_draft", session.id]
  );

  revalidatePath("/activities");
  redirect("/activities");
}

export async function deleteActivityAction(id: number) {
  const session = requireSession();

  if (session.role !== "convenor" || !session.samithi_id) {
    throw new Error("Only Convenors with an assigned Samithi can delete activities");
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
    `INSERT INTO audit_log (entity_type, entity_id, action, changed_by)
     VALUES ('activity', $1, 'draft_deleted', $2)`,
    [id, session.id]
  );

  // Delete the row
  await query(`DELETE FROM activities WHERE id = $1`, [id]);

  revalidatePath("/activities");
  redirect("/activities");
}
