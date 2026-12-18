"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import { pool, query } from "@/lib/db";
import { makePassword } from "@/lib/passwords";
import { logError } from "@/lib/errors";
import { checkCustomPassword, cleanName, convenorUsername, normalisePhone } from "@/lib/accounts";

// Settings → Samithis (operator and admin): add a Samithi with its convenor login, rename it,
// deactivate / reactivate it. Nothing is ever deleted: a deactivated Samithi disappears from the
// login list and the forms (its convenor can't log in), but its past activities stay in reports.
// The special "District Activity" row (is_district) can't be changed here.

type Result<T = {}> = ({ success: true } & T) | { success: false; error: string };
const SERVER_ERROR = { success: false as const, error: "A server error occurred. Please try again." };
const PATHS = ["/operator/settings/samithis", "/operator/settings/convenors", "/operator/settings/logins", "/"];

async function requireEditor() {
  const session = await requireSession();
  return session.role === "operator" || session.role === "admin" ? session : null;
}

function checkSamithiName(name: string): string | null {
  if (name.length < 2 || name.length > 80) return "The Samithi name must be 2 to 80 characters.";
  return null;
}

async function nameTaken(name: string, exceptId?: number): Promise<boolean> {
  const rows = await query(
    `SELECT 1 FROM samithis WHERE lower(name) = lower($1) AND ($2::int IS NULL OR id <> $2)`,
    [name, exceptId ?? null]
  );
  return rows.length > 0;
}

const audit = (entityId: number, action: string, userId: number, field: string | null, oldValue: string | null, newValue: string | null) =>
  query(
    `INSERT INTO audit_log (entity_type, entity_id, action, changed_by, changed_by_name, field_name, old_value, new_value)
     VALUES ('samithi', $1, $2, $3, (SELECT name FROM users WHERE id = $3), $4, $5, $6)`,
    [entityId, action, userId, field, oldValue, newValue]
  );

// New Samithi + its convenor login. The password is the one typed (twice, checked in the form too)
// or a random one; it is returned once for the person to pass on and is stored only as a bcrypt hash.
export async function addSamithiAction(input: {
  samithiName: string;
  convenorName: string;
  phone: string;
  customPassword?: string;
}): Promise<Result<{ password: string; samithiName: string }>> {
  try {
    const session = await requireEditor();
    if (!session) return { success: false, error: "Only the operator or the admin can add a Samithi." };

    const samithiName = cleanName(input?.samithiName);
    const convenorName = cleanName(input?.convenorName);
    const phone = normalisePhone(String(input?.phone ?? ""));
    const nameProblem = checkSamithiName(samithiName);
    if (nameProblem) return { success: false, error: nameProblem };
    if (convenorName.length < 2 || convenorName.length > 100) return { success: false, error: "The convenor name must be 2 to 100 characters." };
    if (phone === null) return { success: false, error: "Phone must be a 10-digit mobile number (or leave it empty)." };

    let password: string;
    if (input?.customPassword !== undefined) {
      if (typeof input.customPassword !== "string") return { success: false, error: "Invalid password." };
      const problem = checkCustomPassword(input.customPassword);
      if (problem) return { success: false, error: problem };
      password = input.customPassword;
    } else {
      password = makePassword("convenor");
    }

    if (await nameTaken(samithiName)) return { success: false, error: `A Samithi named "${samithiName}" already exists (it may be inactive).` };

    const hash = await bcrypt.hash(password, 10);
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const district = (await client.query(`SELECT district_id FROM samithis WHERE NOT is_district ORDER BY id LIMIT 1`)).rows[0]
        ?? (await client.query(`SELECT id AS district_id FROM districts ORDER BY id LIMIT 1`)).rows[0];
      const samithiId: number = (await client.query(
        `INSERT INTO samithis (district_id, name) VALUES ($1, $2) RETURNING id`, [district.district_id, samithiName]
      )).rows[0].id;

      // Unique login username in the usual pattern; add a number if it is somehow taken.
      const base = convenorUsername(samithiName);
      let username = base;
      for (let n = 2; (await client.query(`SELECT 1 FROM users WHERE username = $1`, [username])).rows.length; n++) {
        username = base.replace(/_convenor$/, `${n}_convenor`);
      }
      const userId: number = (await client.query(
        `INSERT INTO users (name, username, role, samithi_id, phone, password_hash) VALUES ($1, $2, 'convenor', $3, $4, $5) RETURNING id`,
        [convenorName, username, samithiId, phone === "" ? null : phone, hash]
      )).rows[0].id;
      await client.query(
        `INSERT INTO audit_log (entity_type, entity_id, action, changed_by, changed_by_name, field_name, new_value)
         VALUES ('samithi', $1, 'created', $2, (SELECT name FROM users WHERE id = $2), 'name', $3),
                ('user', $4, 'created', $2, (SELECT name FROM users WHERE id = $2), 'password', $5)`,
        [samithiId, session.id, samithiName, userId, input?.customPassword !== undefined ? "custom" : "random"]
      );
      await client.query("COMMIT");
    } catch (e) {
      await client.query("ROLLBACK").catch(() => {});
      throw e;
    } finally {
      client.release();
    }

    PATHS.forEach((p) => revalidatePath(p));
    return { success: true, password, samithiName };
  } catch (error: any) {
    if (error?.digest?.startsWith("NEXT_REDIRECT")) throw error;
    await logError("addSamithiAction", error);
    return SERVER_ERROR;
  }
}

export async function renameSamithiAction(samithiId: number, rawName: string): Promise<Result> {
  try {
    const session = await requireEditor();
    if (!session) return { success: false, error: "Only the operator or the admin can rename a Samithi." };
    if (!Number.isInteger(samithiId)) return { success: false, error: "Invalid Samithi." };
    const name = cleanName(rawName);
    const problem = checkSamithiName(name);
    if (problem) return { success: false, error: problem };

    const rows = await query(`SELECT name, is_district FROM samithis WHERE id = $1`, [samithiId]);
    if (rows.length === 0) return { success: false, error: "Samithi not found." };
    if (rows[0].is_district) return { success: false, error: "District Activity can't be renamed here." };
    if (rows[0].name === name) return { success: true };
    if (await nameTaken(name, samithiId)) return { success: false, error: `A Samithi named "${name}" already exists.` };

    await query(`UPDATE samithis SET name = $1 WHERE id = $2`, [name, samithiId]);
    await audit(samithiId, "renamed", session.id, "name", rows[0].name, name);
    PATHS.forEach((p) => revalidatePath(p));
    return { success: true };
  } catch (error: any) {
    if (error?.digest?.startsWith("NEXT_REDIRECT")) throw error;
    await logError("renameSamithiAction", error);
    return SERVER_ERROR;
  }
}

// Deactivate: hidden from the login list and forms; its convenor login is switched off and signed
// out everywhere. Reactivate: both come back. Past activities are never touched.
export async function setSamithiActiveAction(samithiId: number, active: boolean): Promise<Result> {
  try {
    const session = await requireEditor();
    if (!session) return { success: false, error: "Only the operator or the admin can do this." };
    if (!Number.isInteger(samithiId) || typeof active !== "boolean") return { success: false, error: "Invalid request." };

    const rows = await query(`SELECT is_active, is_district FROM samithis WHERE id = $1`, [samithiId]);
    if (rows.length === 0) return { success: false, error: "Samithi not found." };
    if (rows[0].is_district) return { success: false, error: "District Activity can't be changed here." };
    if (rows[0].is_active === active) return { success: true };

    await query(`UPDATE samithis SET is_active = $1 WHERE id = $2`, [active, samithiId]);
    await query(
      `UPDATE users SET is_active = $1, token_version = token_version + CASE WHEN $1 THEN 0 ELSE 1 END
        WHERE samithi_id = $2 AND role = 'convenor'`,
      [active, samithiId]
    );
    await audit(samithiId, active ? "reactivated" : "deactivated", session.id, null, null, null);
    PATHS.forEach((p) => revalidatePath(p));
    return { success: true };
  } catch (error: any) {
    if (error?.digest?.startsWith("NEXT_REDIRECT")) throw error;
    await logError("setSamithiActiveAction", error);
    return SERVER_ERROR;
  }
}
