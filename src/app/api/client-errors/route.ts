import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { query } from "@/lib/db";
import { logError } from "@/lib/errors";

// Pages that crash in the browser report here (from src/app/error.tsx), so the daily health
// check can include them. Open to logged-out users too (the login page can crash), so it is
// capped: at most 100 browser reports are stored per 10 minutes.
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") return NextResponse.json({ ok: false }, { status: 400 });

    const recent = await query(
      `SELECT COUNT(*)::int AS n FROM app_errors WHERE where_from = 'browser' AND created_at > now() - interval '10 minutes'`
    );
    if ((recent[0]?.n ?? 0) >= 100) return NextResponse.json({ ok: true, dropped: true });

    const session = await getSession().catch(() => null);
    const path = typeof body.path === "string" ? body.path.slice(0, 200) : "?";
    const message = typeof body.message === "string" && body.message ? body.message : "Page crashed";
    const detail = [
      typeof body.digest === "string" ? `digest: ${body.digest}` : "",
      typeof body.stack === "string" ? body.stack : "",
      `browser: ${(req.headers.get("user-agent") || "").slice(0, 200)}`,
    ].filter(Boolean).join("\n");

    await logError(`page:${path}`, { message }, { userId: session?.id ?? null, detail, whereFrom: "browser" });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
