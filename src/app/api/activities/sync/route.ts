import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { query } from "@/lib/db";
import { parseActivityInput } from "@/lib/activity-input";
import { parsePhotoIds, photoFolder, syncActivityPhotos } from "@/lib/photos";
import { logError } from "@/lib/errors";

// Receives activities that were saved offline on a phone (see src/components/OfflineSync.tsx).
// Status codes matter to the phone:
//   200 saved (or already saved earlier) -> remove from the phone's queue
//   400 invalid data, can never succeed  -> remove and tell the user
//   401 not logged in / 403 wrong account / 409 other Samithi -> keep and retry later
//   500 server trouble                   -> keep and retry later
export async function POST(req: NextRequest) {
  try {
    const session = await getSession();

    if (!session) {
      return NextResponse.json({ error: "Login required" }, { status: 401 });
    }
    if (session.role !== "convenor" || !session.samithi_id) {
      return NextResponse.json({ error: "Only a Samithi account can sync activities" }, { status: 403 });
    }

    let payload: Record<string, unknown>;
    try {
      payload = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid data" }, { status: 400 });
    }
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return NextResponse.json({ error: "Invalid data" }, { status: 400 });
    }

    // Entries queued while logged in as another Samithi (shared phone) must not be saved
    // under this Samithi. Keep them queued until that Samithi logs in again.
    // Entries queued before this check existed carry no Samithi and are accepted as before.
    if (payload.queued_samithi_id != null && Number(payload.queued_samithi_id) !== session.samithi_id) {
      return NextResponse.json({ error: "This entry belongs to a different Samithi" }, { status: 409 });
    }

    const parsed = await parseActivityInput((k) => payload[k], Object.keys(payload));
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const a = parsed.value;
    const status = payload.status === "draft" ? "draft" : "submitted";

    // Random ID made on the phone; a repeat of the same entry is recognised instead of saved twice.
    const clientRef =
      typeof payload.client_ref === "string" && /^[A-Za-z0-9-]{8,64}$/.test(payload.client_ref)
        ? payload.client_ref
        : null;

    // Ignore payload.id and payload.samithi_id to prevent tampering during sync.
    // Offline sync only supports new entries, not edits.
    const insertRes = await query(
      `INSERT INTO activities (
         samithi_id, wing_id, category_id, activity_type_id, submitted_by, status,
         activity_date, activity_time, location_name, location_map_link,
         male_participants, female_participants, children_participants,
         male_sevadals, female_sevadals, remarks, submitted_at, custom_fields,
         submitted_by_name, client_ref, end_time
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,
                 (SELECT name FROM users WHERE id = $5), $19, $20)
       ON CONFLICT (client_ref) WHERE client_ref IS NOT NULL DO NOTHING
       RETURNING id`,
      [
        session.samithi_id, // Derived strictly from server session
        a.wingId,
        a.categoryId,
        a.activityTypeId,
        session.id,
        status,
        a.activityDate,
        a.activityTime,
        a.locationName,
        a.locationMapLink,
        a.maleParticipants,
        a.femaleParticipants,
        a.childrenParticipants,
        a.maleSevadals,
        a.femaleSevadals,
        a.remarks,
        status === "submitted" ? new Date() : null,
        JSON.stringify(a.customFields),
        clientRef,
        a.endTime,
      ]
    );

    if (insertRes.length === 0) {
      // Already saved by an earlier attempt: report success so the phone clears it.
      const existing = await query(
        `SELECT id FROM activities WHERE client_ref = $1 AND samithi_id = $2`,
        [clientRef, session.samithi_id]
      );
      return NextResponse.json({ success: true, id: existing[0]?.id ?? null, duplicate: true });
    }

    const activityIdToLog = insertRes[0].id;

    // Photos uploaded before the connection dropped (weak-signal fallback) come along with the entry.
    if (clientRef && typeof payload.photo_ids === "string") {
      await syncActivityPhotos({
        activityId: activityIdToLog,
        uploadFolder: photoFolder(session.samithi_id, clientRef),
        wanted: parsePhotoIds(payload.photo_ids),
        userId: session.id,
      });
    }

    await query(
      `INSERT INTO audit_log (entity_type, entity_id, action, changed_by, changed_by_name)
       VALUES ('activity', $1, $2, $3, (SELECT name FROM users WHERE id = $3))`,
      [activityIdToLog, status === "submitted" ? "submitted" : "saved_draft", session.id]
    );

    return NextResponse.json({ success: true, id: activityIdToLog });
  } catch (error: any) {
    await logError("Sync API", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
