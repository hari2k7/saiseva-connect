"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import { query } from "@/lib/db";
import { makePassword } from "@/lib/passwords";
import { logError } from "@/lib/errors";

const MIN_PASSWORD_LENGTH = 6; // also in ResetPasswordButton.tsx
const MAX_PASSWORD_LENGTH = 72; // bcrypt only uses the first 72 bytes

// Checks a password the operator typed. Returns an error message, or null when it is fine.
function checkCustomPassword(password: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) return `The password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  if (Buffer.byteLength(password, "utf8") > MAX_PASSWORD_LENGTH) return `The password is too long (at most ${MAX_PASSWORD_LENGTH} characters).`;
  if (password !== password.trim()) return "The password cannot start or end with a space.";
  return null;
}

// Gives a Samithi account a new password and signs out every device using the old one.
// With customPassword the operator's own choice is used, otherwise a random one is made.
// The password is returned once for the operator to pass on; it is never stored readable.
export async function resetPasswordAction(userId: number, customPassword?: string): Promise<
  { success: true; password: string } | { success: false; error: string }
> {
  try {
    const session = await requireSession();
    if (session.role !== "operator") {
      return { success: false, error: "Only the operator can reset passwords." };
    }
    if (!Number.isInteger(userId)) return { success: false, error: "Invalid account." };

    let password: string;
    if (customPassword !== undefined) {
      if (typeof customPassword !== "string") return { success: false, error: "Invalid password." };
      const problem = checkCustomPassword(customPassword);
      if (problem) return { success: false, error: problem };
      password = customPassword;
    } else {
      password = makePassword("convenor");
    }

    const rows = await query(`SELECT role FROM users WHERE id = $1 AND is_active = TRUE`, [userId]);
    if (rows.length === 0) return { success: false, error: "Account not found." };
    if (rows[0].role !== "convenor") {
      return { success: false, error: "District account passwords are changed with the setup script." };
    }

    const hash = await bcrypt.hash(password, 10);
    await query(
      `UPDATE users SET password_hash = $1, token_version = token_version + 1 WHERE id = $2`,
      [hash, userId]
    );
    await query(
      `INSERT INTO audit_log (entity_type, entity_id, action, changed_by, changed_by_name, new_value)
       VALUES ('user', $1, 'password_reset', $2, (SELECT name FROM users WHERE id = $2), $3)`,
      [userId, session.id, customPassword !== undefined ? "custom" : "random"]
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
