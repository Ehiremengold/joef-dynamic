import { NextRequest, NextResponse } from "next/server";
import { mayManageStudentForTerm } from "@/lib/access";
import { errorResponse } from "@/lib/api";
import { AuthError, requireStaff } from "@/lib/auth/staff";
import { listReportSheets } from "@/lib/data/reports";
import { getStudentById } from "@/lib/data/students";

/**
 * GET /api/students/:id/term-results?termId=: the marks on a pupil's report
 * sheet for a term, so they can be checked on screen before it is printed:
 * { sheet: ReportSheet | null } (null before any marks are entered). Admins
 * and the pupil's class teacher, now or for that term, as with the report
 * sheet itself (mayManageStudentForTerm).
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const staff = await requireStaff();
    const { id } = await params;
    const student = await getStudentById(id);
    if (!student) throw new AuthError("Student not found", 404);
    const termId = req.nextUrl.searchParams.get("termId") || "";
    if (!(await mayManageStudentForTerm(staff, student, termId))) {
      throw new AuthError("Only an admin or this pupil's class teacher can see their results", 403);
    }
    const sheet = (await listReportSheets(id)).find((s) => s.termId === termId) ?? null;
    return NextResponse.json({ sheet });
  } catch (e) {
    return errorResponse(e);
  }
}
