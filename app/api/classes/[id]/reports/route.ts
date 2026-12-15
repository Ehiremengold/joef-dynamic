import { NextRequest, NextResponse } from "next/server";
import { errorResponse } from "@/lib/api";
import { AuthError, requireStaff } from "@/lib/auth/staff";
import { getClassById } from "@/lib/data/classes";
import { getStudentById } from "@/lib/data/students";
import { getTermById } from "@/lib/data/terms";
import { classForTerm, listClassTermReports, saveTermReport, termReportSigner } from "@/lib/data/termReports";
import { MAX_COMMENT_LENGTH, sanitizeRatings } from "@/lib/reportCard";
import { mayManageClass } from "@/lib/access";

type Params = { params: Promise<{ id: string }> };

/** GET /api/classes/:id/reports?termId= — the class teacher's reports for a term. The class teacher or an admin. */
export async function GET(req: NextRequest, { params }: Params) {
  try {
    const staff = await requireStaff();
    const { id } = await params;
    const cls = await getClassById(id);
    if (!cls) return NextResponse.json({ error: "Class not found" }, { status: 404 });
    if (!mayManageClass(staff, cls)) {
      throw new AuthError("Only this class's class teacher or an admin can see its reports", 403);
    }
    const termId = new URL(req.url).searchParams.get("termId") || "";
    if (!(termId && (await getTermById(termId)))) {
      return NextResponse.json({ error: "Choose a valid term" }, { status: 400 });
    }
    return NextResponse.json({ students: await listClassTermReports(id, termId) });
  } catch (e) {
    return errorResponse(e);
  }
}

/**
 * PUT /api/classes/:id/reports — { termId, studentId, ratings, teacherComment }.
 * The class teacher or an admin, and only for a student who was in the class
 * that term. The comment stays the class teacher's: an admin correcting it
 * keeps the name it was signed with (or the class teacher's, if none yet), so
 * the report sheet never shows an admin's name as the class teacher.
 */
export async function PUT(req: NextRequest, { params }: Params) {
  try {
    const staff = await requireStaff();
    const { id } = await params;
    const cls = await getClassById(id);
    if (!cls) return NextResponse.json({ error: "Class not found" }, { status: 404 });
    if (!mayManageClass(staff, cls)) {
      throw new AuthError("Only this class's class teacher or an admin can write its reports", 403);
    }

    const body = await req.json().catch(() => null);
    const teacherComment = String(body?.teacherComment ?? "").trim();
    const [term, student] = await Promise.all([
      getTermById(String(body?.termId || "")),
      getStudentById(String(body?.studentId || "")),
    ]);
    if (!term) return NextResponse.json({ error: "Choose a valid term" }, { status: 400 });
    if (!student) return NextResponse.json({ error: "Student not found" }, { status: 404 });
    if ((await classForTerm(student.id, term.id, student.classId)) !== id) {
      return NextResponse.json({ error: "That student was not in this class that term" }, { status: 400 });
    }
    if (teacherComment.length > MAX_COMMENT_LENGTH) {
      return NextResponse.json({ error: `Keep the comment under ${MAX_COMMENT_LENGTH} characters` }, { status: 400 });
    }

    const signedBy =
      cls.classTeacherId === staff.id
        ? staff.fullName
        : ((await termReportSigner(student.id, term.id)) ?? cls.classTeacherName ?? staff.fullName);
    await saveTermReport({
      studentId: student.id,
      termId: term.id,
      ratings: sanitizeRatings(body?.ratings),
      teacherComment,
      signedBy,
      updatedBy: staff.id,
    });
    return NextResponse.json({ ok: true, signedBy });
  } catch (e) {
    return errorResponse(e);
  }
}
