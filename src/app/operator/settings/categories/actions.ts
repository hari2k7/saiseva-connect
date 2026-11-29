"use server";

import { revalidatePath } from "next/cache";
import type { PoolClient } from "pg";
import { requireSession, SessionUser } from "@/lib/auth";
import { pool, query } from "@/lib/db";
import { logError } from "@/lib/errors";

// Category management (admin and operator).
// "Remove" is safe for history: anything already used by an activity is hidden instead of deleted,
// so old activities and reports keep their category, activity type and field labels.

type Result<T = {}> = ({ success: true } & T) | { success: false; error: string };

export type FieldType = "number" | "text" | "textarea" | "list";
const FIELD_TYPES: FieldType[] = ["number", "text", "textarea", "list"];
const PATH = "/operator/settings/categories";

async function requireAdmin(): Promise<SessionUser | null> {
  const session = await requireSession();
  return session.role === "admin" || session.role === "operator" ? session : null;
}

const NOT_ADMIN = { success: false as const, error: "Only the admin or the operator can change categories." };
const SERVER_ERROR = { success: false as const, error: "A server error occurred. Please try again." };

function cleanName(raw: unknown, what: string): string | { error: string } {
  const name = String(raw ?? "").trim().replace(/\s+/g, " ");
  if (name.length < 2 || name.length > 80) return { error: `${what} must be 2 to 80 characters.` };
  return name;
}

async function withTx<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const out = await fn(client);
    await client.query("COMMIT");
    return out;
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}

async function audit(c: PoolClient, s: SessionUser, entity: string, id: number, action: string, oldV: string | null = null, newV: string | null = null) {
  await c.query(
    `INSERT INTO audit_log (entity_type, entity_id, action, changed_by, changed_by_name, field_name, old_value, new_value)
     VALUES ($1, $2, $3, $4, (SELECT name FROM users WHERE id = $4), 'name', $5, $6)`,
    [entity, id, action, s.id, oldV, newV]
  );
}

async function handle(error: any, where: string) {
  if (error?.digest?.startsWith("NEXT_REDIRECT")) throw error;
  if (error?.code === "23505") return { success: false as const, error: "That name is already used." };
  await logError(where, error);
  return SERVER_ERROR;
}

// ---------------- Categories ----------------

export async function createCategoryAction(wingId: number, rawName: string, rawTypes: string): Promise<Result<{ id: number }>> {
  try {
    const s = await requireAdmin();
    if (!s) return NOT_ADMIN;
    const name = cleanName(rawName, "Category name");
    if (typeof name !== "string") return { success: false, error: name.error };

    const typeNames = Array.from(new Set(
      rawTypes.split(/\r?\n/).map((t) => t.trim().replace(/\s+/g, " ")).filter(Boolean)
    ));
    for (const t of typeNames) {
      const ok = cleanName(t, "Activity type name");
      if (typeof ok !== "string") return { success: false, error: `${ok.error} ("${t}")` };
    }
    // A category needs at least one activity type for the form; default to one named like the category.
    if (typeNames.length === 0) typeNames.push(name);

    const id = await withTx(async (c) => {
      const wing = await c.query(`SELECT 1 FROM wings WHERE id = $1`, [wingId]);
      if (wing.rowCount === 0) throw Object.assign(new Error("wing"), { userMessage: "Wing not found." });
      const dup = await c.query(`SELECT 1 FROM categories WHERE wing_id = $1 AND lower(name) = lower($2)`, [wingId, name]);
      if (dup.rowCount) throw Object.assign(new Error("dup"), { userMessage: `A category named "${name}" already exists in this wing.` });

      const { rows } = await c.query(
        `INSERT INTO categories (wing_id, name, sort_order)
         VALUES ($1, $2, COALESCE((SELECT MAX(sort_order) FROM categories WHERE wing_id = $1), 0) + 1)
         RETURNING id`,
        [wingId, name]
      );
      const catId = rows[0].id as number;
      for (let i = 0; i < typeNames.length; i++) {
        await c.query(`INSERT INTO activity_types (category_id, name, sort_order) VALUES ($1, $2, $3)`, [catId, typeNames[i], i + 1]);
      }
      await audit(c, s, "category", catId, "created", null, name);
      return catId;
    });

    revalidatePath(PATH);
    return { success: true, id };
  } catch (error: any) {
    if (error?.userMessage) return { success: false, error: error.userMessage };
    return handle(error, "createCategoryAction");
  }
}

export async function renameCategoryAction(categoryId: number, rawName: string): Promise<Result> {
  try {
    const s = await requireAdmin();
    if (!s) return NOT_ADMIN;
    const name = cleanName(rawName, "Category name");
    if (typeof name !== "string") return { success: false, error: name.error };

    const msg = await withTx(async (c) => {
      const cur = await c.query(`SELECT name, wing_id FROM categories WHERE id = $1`, [categoryId]);
      if (!cur.rowCount) return "Category not found.";
      if (cur.rows[0].name === name) return null;
      const dup = await c.query(
        `SELECT 1 FROM categories WHERE wing_id = $1 AND lower(name) = lower($2) AND id <> $3`,
        [cur.rows[0].wing_id, name, categoryId]
      );
      if (dup.rowCount) return `A category named "${name}" already exists in this wing.`;
      await c.query(`UPDATE categories SET name = $1 WHERE id = $2`, [name, categoryId]);
      await audit(c, s, "category", categoryId, "renamed", cur.rows[0].name, name);
      return null;
    });
    if (msg) return { success: false, error: msg };

    revalidatePath(PATH);
    return { success: true };
  } catch (error) {
    return handle(error, "renameCategoryAction");
  }
}

// Deletes the category (with its types and fields) if no activity ever used it; otherwise hides it.
export async function removeCategoryAction(categoryId: number): Promise<Result<{ mode: "deleted" | "hidden" }>> {
  try {
    const s = await requireAdmin();
    if (!s) return NOT_ADMIN;

    const mode = await withTx(async (c) => {
      const cur = await c.query(`SELECT name FROM categories WHERE id = $1`, [categoryId]);
      if (!cur.rowCount) throw Object.assign(new Error("nf"), { userMessage: "Category not found." });
      const used = await c.query(`SELECT 1 FROM activities WHERE category_id = $1 LIMIT 1`, [categoryId]);

      if (used.rowCount) {
        await c.query(`UPDATE categories SET is_active = FALSE WHERE id = $1`, [categoryId]);
        await audit(c, s, "category", categoryId, "hidden", cur.rows[0].name, null);
        return "hidden" as const;
      }
      await c.query(
        `DELETE FROM field_definitions
          WHERE category_id = $1
             OR activity_type_id IN (SELECT id FROM activity_types WHERE category_id = $1)`,
        [categoryId]
      );
      await c.query(`DELETE FROM activity_types WHERE category_id = $1`, [categoryId]);
      await c.query(`DELETE FROM categories WHERE id = $1`, [categoryId]);
      await audit(c, s, "category", categoryId, "deleted", cur.rows[0].name, null);
      return "deleted" as const;
    });

    revalidatePath(PATH);
    return { success: true, mode };
  } catch (error: any) {
    if (error?.userMessage) return { success: false, error: error.userMessage };
    return handle(error, "removeCategoryAction");
  }
}

export async function restoreCategoryAction(categoryId: number): Promise<Result> {
  try {
    const s = await requireAdmin();
    if (!s) return NOT_ADMIN;
    await withTx(async (c) => {
      const r = await c.query(`UPDATE categories SET is_active = TRUE WHERE id = $1 RETURNING name`, [categoryId]);
      if (r.rowCount) await audit(c, s, "category", categoryId, "restored", null, r.rows[0].name);
    });
    revalidatePath(PATH);
    return { success: true };
  } catch (error) {
    return handle(error, "restoreCategoryAction");
  }
}

// ---------------- Activity types ----------------

export async function addActivityTypeAction(categoryId: number, rawName: string): Promise<Result> {
  try {
    const s = await requireAdmin();
    if (!s) return NOT_ADMIN;
    const name = cleanName(rawName, "Activity type name");
    if (typeof name !== "string") return { success: false, error: name.error };

    const msg = await withTx(async (c) => {
      const dup = await c.query(`SELECT 1 FROM activity_types WHERE category_id = $1 AND lower(name) = lower($2)`, [categoryId, name]);
      if (dup.rowCount) return `"${name}" already exists in this category.`;
      const r = await c.query(
        `INSERT INTO activity_types (category_id, name, sort_order)
         SELECT $1, $2, COALESCE((SELECT MAX(sort_order) FROM activity_types WHERE category_id = $1), 0) + 1
          WHERE EXISTS (SELECT 1 FROM categories WHERE id = $1)
         RETURNING id`,
        [categoryId, name]
      );
      if (!r.rowCount) return "Category not found.";
      await audit(c, s, "activity_type", r.rows[0].id, "created", null, name);
      return null;
    });
    if (msg) return { success: false, error: msg };
    revalidatePath(PATH);
    return { success: true };
  } catch (error) {
    return handle(error, "addActivityTypeAction");
  }
}

export async function renameActivityTypeAction(typeId: number, rawName: string): Promise<Result> {
  try {
    const s = await requireAdmin();
    if (!s) return NOT_ADMIN;
    const name = cleanName(rawName, "Activity type name");
    if (typeof name !== "string") return { success: false, error: name.error };

    const msg = await withTx(async (c) => {
      const cur = await c.query(`SELECT name, category_id FROM activity_types WHERE id = $1`, [typeId]);
      if (!cur.rowCount) return "Activity type not found.";
      if (cur.rows[0].name === name) return null;
      const dup = await c.query(
        `SELECT 1 FROM activity_types WHERE category_id = $1 AND lower(name) = lower($2) AND id <> $3`,
        [cur.rows[0].category_id, name, typeId]
      );
      if (dup.rowCount) return `"${name}" already exists in this category.`;
      await c.query(`UPDATE activity_types SET name = $1 WHERE id = $2`, [name, typeId]);
      await audit(c, s, "activity_type", typeId, "renamed", cur.rows[0].name, name);
      return null;
    });
    if (msg) return { success: false, error: msg };
    revalidatePath(PATH);
    return { success: true };
  } catch (error) {
    return handle(error, "renameActivityTypeAction");
  }
}

export async function removeActivityTypeAction(typeId: number): Promise<Result<{ mode: "deleted" | "hidden" }>> {
  try {
    const s = await requireAdmin();
    if (!s) return NOT_ADMIN;

    const out = await withTx(async (c) => {
      const cur = await c.query(`SELECT name, category_id FROM activity_types WHERE id = $1`, [typeId]);
      if (!cur.rowCount) return { error: "Activity type not found." };
      const others = await c.query(
        `SELECT 1 FROM activity_types WHERE category_id = $1 AND is_active AND id <> $2 LIMIT 1`,
        [cur.rows[0].category_id, typeId]
      );
      if (!others.rowCount) {
        return { error: "A category needs at least one activity type. Add another one first, or remove the whole category." };
      }
      const used = await c.query(`SELECT 1 FROM activities WHERE activity_type_id = $1 LIMIT 1`, [typeId]);
      if (used.rowCount) {
        await c.query(`UPDATE activity_types SET is_active = FALSE WHERE id = $1`, [typeId]);
        await audit(c, s, "activity_type", typeId, "hidden", cur.rows[0].name, null);
        return { mode: "hidden" as const };
      }
      await c.query(`DELETE FROM field_definitions WHERE activity_type_id = $1`, [typeId]);
      await c.query(`DELETE FROM activity_types WHERE id = $1`, [typeId]);
      await audit(c, s, "activity_type", typeId, "deleted", cur.rows[0].name, null);
      return { mode: "deleted" as const };
    });
    if ("error" in out) return { success: false, error: out.error! };
    revalidatePath(PATH);
    return { success: true, mode: out.mode };
  } catch (error) {
    return handle(error, "removeActivityTypeAction");
  }
}

export async function restoreActivityTypeAction(typeId: number): Promise<Result> {
  try {
    const s = await requireAdmin();
    if (!s) return NOT_ADMIN;
    await withTx(async (c) => {
      const r = await c.query(`UPDATE activity_types SET is_active = TRUE WHERE id = $1 RETURNING name`, [typeId]);
      if (r.rowCount) await audit(c, s, "activity_type", typeId, "restored", null, r.rows[0].name);
    });
    revalidatePath(PATH);
    return { success: true };
  } catch (error) {
    return handle(error, "restoreActivityTypeAction");
  }
}

// ---------------- Custom fields (category scope) ----------------

function makeKey(label: string): string {
  const base = label.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40);
  return base || "field";
}

export async function addFieldAction(categoryId: number, rawLabel: string, type: FieldType, required: boolean): Promise<Result> {
  try {
    const s = await requireAdmin();
    if (!s) return NOT_ADMIN;
    const label = cleanName(rawLabel, "Field name");
    if (typeof label !== "string") return { success: false, error: label.error };
    if (!FIELD_TYPES.includes(type)) return { success: false, error: "Invalid field type." };

    const msg = await withTx(async (c) => {
      const cat = await c.query(`SELECT 1 FROM categories WHERE id = $1`, [categoryId]);
      if (!cat.rowCount) return "Category not found.";
      const dup = await c.query(
        `SELECT 1 FROM field_definitions WHERE scope = 'category' AND category_id = $1 AND lower(label) = lower($2) AND is_active`,
        [categoryId, label]
      );
      if (dup.rowCount) return `A field named "${label}" already exists in this category.`;

      // field_key is what activities store their value under; it must be unique and never change.
      const base = makeKey(label);
      const taken = new Set(
        (await c.query(`SELECT field_key FROM field_definitions WHERE field_key LIKE $1`, [`${base}%`])).rows.map((r) => r.field_key)
      );
      let key = base;
      for (let n = 2; taken.has(key); n++) key = `${base}_${n}`;

      const r = await c.query(
        `INSERT INTO field_definitions (scope, category_id, field_key, label, field_type, is_required, sort_order)
         VALUES ('category', $1, $2, $3, $4, $5,
                 COALESCE((SELECT MAX(sort_order) FROM field_definitions WHERE category_id = $1), 0) + 1)
         RETURNING id`,
        [categoryId, key, label, type, required]
      );
      await audit(c, s, "field", r.rows[0].id, "created", null, label);
      return null;
    });
    if (msg) return { success: false, error: msg };
    revalidatePath(PATH);
    return { success: true };
  } catch (error) {
    return handle(error, "addFieldAction");
  }
}

// Label and "required" can change; the type can only change while no activity has a value for it.
export async function updateFieldAction(fieldId: number, rawLabel: string, type: FieldType, required: boolean): Promise<Result> {
  try {
    const s = await requireAdmin();
    if (!s) return NOT_ADMIN;
    const label = cleanName(rawLabel, "Field name");
    if (typeof label !== "string") return { success: false, error: label.error };
    if (!FIELD_TYPES.includes(type)) return { success: false, error: "Invalid field type." };

    const msg = await withTx(async (c) => {
      const cur = await c.query(
        `SELECT label, field_type, field_key, category_id FROM field_definitions WHERE id = $1 AND scope = 'category'`,
        [fieldId]
      );
      if (!cur.rowCount) return "Field not found.";
      const f = cur.rows[0];
      if (f.field_type !== type) {
        const used = await c.query(`SELECT 1 FROM activities WHERE custom_fields ? $1 LIMIT 1`, [f.field_key]);
        if (used.rowCount) return "This field already has data, so its type can't change. Remove it and add a new field instead.";
      }
      const dup = await c.query(
        `SELECT 1 FROM field_definitions WHERE scope = 'category' AND category_id = $1 AND lower(label) = lower($2) AND id <> $3 AND is_active`,
        [f.category_id, label, fieldId]
      );
      if (dup.rowCount) return `A field named "${label}" already exists in this category.`;
      await c.query(
        `UPDATE field_definitions SET label = $1, field_type = $2, is_required = $3 WHERE id = $4`,
        [label, type, required, fieldId]
      );
      await audit(c, s, "field", fieldId, "updated", f.label, label);
      return null;
    });
    if (msg) return { success: false, error: msg };
    revalidatePath(PATH);
    return { success: true };
  } catch (error) {
    return handle(error, "updateFieldAction");
  }
}

export async function removeFieldAction(fieldId: number): Promise<Result<{ mode: "deleted" | "hidden" }>> {
  try {
    const s = await requireAdmin();
    if (!s) return NOT_ADMIN;
    const out = await withTx(async (c) => {
      const cur = await c.query(`SELECT label, field_key FROM field_definitions WHERE id = $1 AND scope = 'category'`, [fieldId]);
      if (!cur.rowCount) return { error: "Field not found." };
      const used = await c.query(`SELECT 1 FROM activities WHERE custom_fields ? $1 LIMIT 1`, [cur.rows[0].field_key]);
      if (used.rowCount) {
        await c.query(`UPDATE field_definitions SET is_active = FALSE WHERE id = $1`, [fieldId]);
        await audit(c, s, "field", fieldId, "hidden", cur.rows[0].label, null);
        return { mode: "hidden" as const };
      }
      await c.query(`DELETE FROM field_definitions WHERE id = $1`, [fieldId]);
      await audit(c, s, "field", fieldId, "deleted", cur.rows[0].label, null);
      return { mode: "deleted" as const };
    });
    if ("error" in out) return { success: false, error: out.error! };
    revalidatePath(PATH);
    return { success: true, mode: out.mode };
  } catch (error) {
    return handle(error, "removeFieldAction");
  }
}

export async function restoreFieldAction(fieldId: number): Promise<Result> {
  try {
    const s = await requireAdmin();
    if (!s) return NOT_ADMIN;
    await withTx(async (c) => {
      const r = await c.query(`UPDATE field_definitions SET is_active = TRUE WHERE id = $1 RETURNING label`, [fieldId]);
      if (r.rowCount) await audit(c, s, "field", fieldId, "restored", null, r.rows[0].label);
    });
    revalidatePath(PATH);
    return { success: true };
  } catch (error) {
    return handle(error, "restoreFieldAction");
  }
}
