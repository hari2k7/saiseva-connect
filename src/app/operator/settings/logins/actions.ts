"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import { query } from "@/lib/db";
import { makePassword } from "@/lib/passwords";
import { logError } from "@/lib/errors";

// Gives a Samithi account a new random password and signs out every device using the old one.
// The new password is returned once for the operator to pass on; it is never stored readable.
export async function resetPasswordAction(userId: number): Promise<
  { success: true; password: string } | { success: false; error: string }
> {
  try {
    const session = await requireSession();
    if (session.role !== "operator") {
      return { success: false, error: "Only the operator can reset passwords." };
    }
    if (!Number.isInteger(userId)) return { success: false, error: "Invalid account." };

    const rows = await query(`SELECT role FROM users WHERE id = $1 AND is_active = TRUE`, [userId]);
    if (rows.length === 0) return { success: false, error: "Account not found." };
    if (rows[0].role !== "convenor") {
      return { success: false, error: "District account passwords are changed with the setup script." };
    }

    const password = makePassword("convenor");
    const hash = await bcrypt.hash(password, 10);
    await query(
      `UPDATE users SET password_hash = $1, token_version = token_version + 1 WHERE id = $2`,
      [hash, userId]
    );
    await query(
      `INSERT INTO audit_log (entity_type, entity_id, action, changed_by, changed_by_name)
       VALUES ('user', $1, 'password_reset', $2, (SELECT name FROM users WHERE id = $2))`,
      [userId, session.id]
    );

    revalidatePath("/operator/settings/logins");
    return { success: true, password };
  } catch (error: any) {
    if (error?.digest?.startsWith("NEXT_REDIRECT")) {
      throw error;
    }
    await logError("resetPasswordAction", error);
    return { success: false, error: "A server error occurred. Please try again." };
  }
}
