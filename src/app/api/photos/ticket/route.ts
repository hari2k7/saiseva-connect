import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { isRef, photoFolder, signUpload } from "@/lib/photos";
import { logError } from "@/lib/errors";

// Upload ticket for photos that were taken offline and are uploaded later by the offline sync
// (src/components/OfflineSync.tsx). Same rules as the form's ticket: convenors only, only into the
// folder of that queued entry (saiseva/s<own Samithi>/<client_ref>). Answers with JSON, never a
// redirect, so a background sync can't move the user to another page.
//   401 not logged in · 403 not a convenor · 409 entry made for another Samithi · 400 bad request
export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: "Login required" }, { status: 401 });
    if (session.role !== "convenor" || !session.samithi_id) return NextResponse.json({ error: "Only a Samithi account can upload these photos" }, { status: 403 });
    const body = await request.json().catch(() => null);
    if (!body || !isRef(body.ref)) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    if (Number(body.samithiId) !== session.samithi_id) return NextResponse.json({ error: "This entry belongs to a different Samithi" }, { status: 409 });
    return NextResponse.json({ ticket: signUpload(photoFolder(session.samithi_id, body.ref)) });
  } catch (error) {
    await logError("Photo ticket API", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
