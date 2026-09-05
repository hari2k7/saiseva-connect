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

export async function saveActivityAction(formData: FormData, status: "draft" | "submitted") {
  const session = requireSession();

  if (session.role !== "convenor" || !session.samithi_id) {
    throw new Error("Only Convenors with an assigned Samithi can submit activities");
  }

  const wingId = Number(formData.get("wing_id"));
  const categoryId = Number(formData.get("category_id"));
  const activityTypeId = Number(formData.get("activity_type_id"));

  await query(
    `INSERT INTO activities (
       samithi_id, wing_id, category_id, activity_type_id, submitted_by, status,
       activity_date, activity_time, location_name, location_map_link,
       male_participants, female_participants, children_participants,
       male_sevadals, female_sevadals, remarks, submitted_at
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)`,
    [
      session.samithi_id,
      wingId,
      categoryId,
      activityTypeId,
      session.id,
      status,
      formData.get("activity_date") || null,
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

  await query(
    `INSERT INTO audit_log (entity_type, entity_id, action, changed_by)
     VALUES ('activity', currval('activities_id_seq'), $1, $2)`,
    [status === "submitted" ? "submitted" : "saved_draft", session.id]
  );

  revalidatePath("/activities");
  redirect("/activities");
}
