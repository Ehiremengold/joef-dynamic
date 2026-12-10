import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/api";
import { AuthError, requireStaff } from "@/lib/auth/staff";
import { getPromotion, undoPromotion } from "@/lib/data/promotions";
import { ADMIN_ONLY, isAdmin } from "@/lib/roles";

type Params = { params: Promise<{ id: string }> };

/**
 * DELETE /api/promotions/:id — undo a move: the student goes back to the
 * class they came from. Admins only, as promotion is.
 */
export async function DELETE(_req: Request, { params }: Params) {
  try {
    const staff = await requireStaff();
    const { id } = await params;
    const promotion = await getPromotion(id);
    if (!promotion) return NextResponse.json({ error: "Already undone" }, { status: 404 });
    if (!isAdmin(staff.role)) throw new AuthError(ADMIN_ONLY.promotion, 403);
    await undoPromotion(id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
