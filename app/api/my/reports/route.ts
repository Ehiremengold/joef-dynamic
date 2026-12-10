import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/api";
import { getTakerSession } from "@/lib/auth/session";
import { listReleasedReports } from "@/lib/data/reports";
import { PUPIL_SIGN_IN } from "@/lib/pdf/pupilDocument";

/**
 * GET /api/my/reports — the signed-in pupil's report sheets they may see:
 * the terms an admin has released, newest first. { reports: [{ termId,
 * termName, sessionId, sessionName }] }
 */
export async function GET() {
  try {
    const taker = await getTakerSession();
    if (!taker || taker.kind !== "student") {
      return NextResponse.json({ error: PUPIL_SIGN_IN }, { status: 401 });
    }
    return NextResponse.json({ reports: await listReleasedReports(taker.id) });
  } catch (e) {
    return errorResponse(e);
  }
}
