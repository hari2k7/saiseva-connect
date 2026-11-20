"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import { query } from "@/lib/db";
import { logError } from "@/lib/errors";

// Accepts "98765 43210", "+91 98765-43210", "09876543210" etc.
// Returns the 10-digit number, "" for blank, or null if invalid.
function normalisePhone(raw: string): string | null {
  const digits = raw.replace(/[\s\-()]/g, "").replace(/^\+?91(?=\d{10}$)/, "").replace(/^0(?=\d{10}$)/, "");
  if (digits === "") return "";
  return /^[6-9]\d{9}$/.test(digits) ? digits : null;
}

export async function updateConvenorAction(formData: FormData) {
  try {
    const session = await requireSession();
    if (session.role !== "operator") {
      return { success: false, error: "Only the operator can change convenor details." };
    }

    const userId = Number(formData.get("user_id"));
    const name = String(formData.get("name") ?? "").trim().replace(/\s+/g, " ");
    const phone = normalisePhone(String(formData.get("phone") ?? ""));

    if (!Number.isInteger(userId)) return { success: false, error: "Invalid convenor." };
    if (name.length < 2 || name.length > 100) return { success: false, error: "Name must be 2 to 100 characters." };
    if (phone === null) return { success: false, error: "Phone must be a 10-digit mobile number." };

    const rows = await query(`SELECT name, phone FROM users WHERE id = $1 AND role = 'convenor'`, [userId]);
    if (rows.length === 0) return { success: false, error: "Convenor not found." };
    const old = rows[0];
    const newPhone = phone === "" ? null : phone;

    if (old.name === name && (old.phone ?? null) === newPhone) {
      return { success: true };
    }

    await query(`UPDATE users SET name = $1, phone = $2 WHERE id = $3`, [name, newPhone, userId]);

    // Record what changed. Past activities keep their own stored submitted_by_name.
    const changes: [string, string | null, string | null][] = [];
    if (old.name !== name) changes.push(["name", old.name, name]);
    if ((old.phone ?? null) !== newPhone) changes.push(["phone", old.phone ?? null, newPhone]);
    for (const [field, oldValue, newValue] of changes) {
      await query(
        `INSERT INTO audit_log (entity_type, entity_id, action, changed_by, changed_by_name, field_name, old_value, new_value)
         VALUES ('user', $1, 'updated', $2, (SELECT name FROM users WHERE id = $2), $3, $4, $5)`,
        [userId, session.id, field, oldValue, newValue]
      );
    }

    revalidatePath("/operator/settings/convenors");
    return { success: true };
  } catch (error: any) {
    if (error?.digest?.startsWith("NEXT_REDIRECT")) {
      throw error;
    }
    await logError("updateConvenorAction", error);
    return { success: false, error: "A server error occurred while saving. Please try again." };
  }
}
