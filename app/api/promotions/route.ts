import { NextRequest, NextResponse } from "next/server";
import { errorResponse } from "@/lib/api";
import { AuthError, requireStaff } from "@/lib/auth/staff";
import { promotionProgress } from "@/lib/data/promotions";
import { getSessionById } from "@/lib/data/terms";
import { sessionStartYear } from "@/lib/promotion";
import { ADMIN_ONLY, isAdmin } from "@/lib/roles";

/**
 * GET /api/promotions?sessionId= — admins only: for each class,
 * how many students still wait to be moved (or, in SS3, graduated) into the
 * session and how many are active there: { progress: { [classId]: { toMove,
 * active } } }. Classes with no active students are left out.
 */
export async function GET(req: NextRequest) {
  try {
    const staff = await requireStaff();
    const sessionId = new URL(req.url).searchParams.get("sessionId") || "";
    const session = sessionId ? await getSessionById(sessionId) : null;
    if (!session) {
      return NextResponse.json({ error: "Choose a valid session" }, { status: 400 });
    }
    if (!isAdmin(staff.role)) throw new AuthError(ADMIN_ONLY.promotion, 403);
    const progress = await promotionProgress(session.id, sessionStartYear(session.name));
    return NextResponse.json({ progress: Object.fromEntries(progress) });
  } catch (e) {
    return errorResponse(e);
  }
}
