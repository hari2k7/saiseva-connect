import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { query } from "@/lib/db";

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    
    if (!session) {
      return NextResponse.json({ error: "Login required" }, { status: 401 });
    }
    if (session.role !== "convenor" || !session.samithi_id) {
      return NextResponse.json({ error: "Only a Samithi account can sync activities" }, { status: 403 });
    }

    const payload = await req.json();

    // Entries queued while logged in as another Samithi (shared phone) must not be saved
    // under this Samithi. Keep them queued until that Samithi logs in again.
    // Entries queued before this check existed carry no Samithi and are accepted as before.
    if (payload.queued_samithi_id != null && Number(payload.queued_samithi_id) !== session.samithi_id) {
      return NextResponse.json({ error: "This entry belongs to a different Samithi" }, { status: 409 });
    }

    const wingId = Number(payload.wing_id);
    const categoryId = Number(payload.category_id);
    const activityTypeId = Number(payload.activity_type_id);

    if (isNaN(wingId) || isNaN(categoryId) || isNaN(activityTypeId)) {
      return NextResponse.json({ error: "Invalid taxonomy input" }, { status: 400 });
    }

    const maleParticipants = Number(payload.male_participants || 0);
    const femaleParticipants = Number(payload.female_participants || 0);
    const childrenParticipants = Number(payload.children_participants || 0);
    const maleSevadals = Number(payload.male_sevadals || 0);
    const femaleSevadals = Number(payload.female_sevadals || 0);

    if (isNaN(maleParticipants) || isNaN(femaleParticipants) || isNaN(childrenParticipants) || isNaN(maleSevadals) || isNaN(femaleSevadals)) {
      return NextResponse.json({ error: "Invalid numeric values for participants or sevadals" }, { status: 400 });
    }

    const status = payload.status === "draft" ? "draft" : "submitted";
    const activityDateStr = payload.activity_date || null;
    
    if (activityDateStr) {
      const todayIST = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
      if (activityDateStr > todayIST) {
        return NextResponse.json({ error: "Future date not allowed" }, { status: 400 });
      }
    }

    // Ignore payload.id and payload.samithi_id to prevent tampering during sync
    // The requirement is that offline sync only supports new submissions, not edits.
    
    const insertRes = await query(
      `INSERT INTO activities (
         samithi_id, wing_id, category_id, activity_type_id, submitted_by, status,
         activity_date, activity_time, location_name, location_map_link,
         male_participants, female_participants, children_participants,
         male_sevadals, female_sevadals, remarks, submitted_at, submitted_by_name
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,
                 (SELECT name FROM users WHERE id = $5)) RETURNING id`,
      [
        session.samithi_id, // Derived strictly from server session
        wingId,
        categoryId,
        activityTypeId,
        session.id,
        status,
        activityDateStr,
        payload.activity_time || null,
        payload.location_name || null,
        payload.location_map_link || null,
        maleParticipants,
        femaleParticipants,
        childrenParticipants,
        maleSevadals,
        femaleSevadals,
        payload.remarks || null,
        status === "submitted" ? new Date() : null,
      ]
    );

    const activityIdToLog = insertRes[0].id;

    await query(
      `INSERT INTO audit_log (entity_type, entity_id, action, changed_by, changed_by_name)
       VALUES ('activity', $1, $2, $3, (SELECT name FROM users WHERE id = $3))`,
      [activityIdToLog, status === "submitted" ? "submitted" : "saved_draft", session.id]
    );

    return NextResponse.json({ success: true, id: activityIdToLog });
  } catch (error: any) {
    console.error("Sync API error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
