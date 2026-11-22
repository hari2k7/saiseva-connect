"use server";

import { requireSession } from "@/lib/auth";
import { query } from "@/lib/db";
import { deleteFromStorage, inFolder, isRef, photoFolder, signUpload, UploadTicket } from "@/lib/photos";
import { logError } from "@/lib/errors";

// Which folder this form may upload into: the activity's own folder when editing (draft or submitted), otherwise the
// new entry's client_ref folder. The operator adding an activity passes the chosen Samithi (forSamithiId) and can
// only upload for a new entry. Returns null if the user may not upload here.
async function folderFor(ref: string | null, editId: number | null, forSamithiId?: number | null): Promise<string | null> {
  const session = await requireSession();
  if (session.role === "operator") {
    if (editId || !isRef(ref) || !Number.isInteger(forSamithiId) || (forSamithiId as number) <= 0) return null;
    const rows = await query(`SELECT 1 FROM samithis WHERE id = $1 AND is_active = TRUE`, [forSamithiId]);
    return rows.length ? photoFolder(forSamithiId as number, ref as string) : null;
  }
  if (session.role !== "convenor" || !session.samithi_id) return null;
  if (editId) {
    const rows = await query(
      `SELECT 1 FROM activities WHERE id = $1 AND samithi_id = $2`,
      [editId, session.samithi_id]
    );
    return rows.length ? photoFolder(session.samithi_id, `act-${editId}`) : null;
  }
  return isRef(ref) ? photoFolder(session.samithi_id, ref) : null;
}

export async function getPhotoUploadTicketAction(
  ref: string | null,
  editId: number | null,
  forSamithiId?: number | null
): Promise<{ success: true; ticket: UploadTicket } | { success: false; error: string }> {
  try {
    const folder = await folderFor(ref, Number.isInteger(editId) ? editId : null, forSamithiId);
    if (!folder) return { success: false, error: "Photos can't be added to this activity." };
    return { success: true, ticket: signUpload(folder) };
  } catch (error: any) {
    if (error?.digest?.startsWith("NEXT_REDIRECT")) throw error;
    await logError("getPhotoUploadTicketAction", error);
    return { success: false, error: "The photo service is not available right now." };
  }
}

// A photo uploaded and then removed before the activity was saved: delete it from storage now,
// so it doesn't sit there unused. Photos already linked to an activity are left for the save.
export async function discardPendingPhotoAction(
  publicId: string,
  ref: string | null,
  editId: number | null,
  forSamithiId?: number | null
): Promise<{ success: boolean }> {
  try {
    const folder = await folderFor(ref, Number.isInteger(editId) ? editId : null, forSamithiId);
    if (!folder || !inFolder(publicId, folder)) return { success: false };
    const linked = await query(`SELECT 1 FROM activity_photos WHERE public_id = $1`, [publicId]);
    if (linked.length === 0) await deleteFromStorage([publicId]);
    return { success: true };
  } catch (error: any) {
    if (error?.digest?.startsWith("NEXT_REDIRECT")) throw error;
    await logError("discardPendingPhotoAction", error);
    return { success: false };
  }
}
