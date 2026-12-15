import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/lib/roles";
import { errorResponse } from "@/lib/api";
import { AuthError, requireStaff } from "@/lib/auth/staff";
import { getClassById } from "@/lib/data/classes";
import { getStudentById } from "@/lib/data/students";
import { addStudentExemptions, listStudentExemptions, removeStudentExemptions } from "@/lib/data/subjects";
import { dropSubjects, marksInSubjects } from "@/lib/data/termScores";
import { getCurrentTerm } from "@/lib/data/terms";

type Params = { params: Promise<{ id: string }> };

/** Admins may edit any student; a teacher may only edit their own class's students. */
async function assertCanEditStudent(studentClassId: string | null) {
  const staff = await requireStaff();
  if (isAdmin(staff.role)) return staff;
  if (studentClassId) {
    const cls = await getClassById(studentClassId);
    if (cls?.classTeacherId === staff.id) return staff;
  }
  throw new AuthError("Only an admin or this student's class teacher may do that", 403);
}

/**
 * GET /api/students/:id/subject-exemptions — subjects this student isn't
 * taking this term: exempt, with no mark for it this term (a mark shows they
 * took it, as on the score sheet). Admins and their class teacher.
 */
export async function GET(_req: Request, { params }: Params) {
  try {
    const { id } = await params;
    const student = await getStudentById(id);
    if (!student) return NextResponse.json({ error: "Student not found" }, { status: 404 });
    await assertCanEditStudent(student.classId);
    const [exempt, term] = await Promise.all([listStudentExemptions(id), getCurrentTerm()]);
    const marked = new Set(term ? (await marksInSubjects(id, term.id, exempt)).map((m) => m.subjectId) : []);
    return NextResponse.json({ subjectIds: exempt.filter((sid) => !marked.has(sid)) });
  } catch (e) {
    return errorResponse(e);
  }
}

const ids = (v: unknown): string[] | null => (Array.isArray(v) ? Array.from(new Set(v.map(String))) : null);

/**
 * PUT /api/students/:id/subject-exemptions — change which subjects they take.
 * { drop: string[], take: string[], confirmedMarks?: [{ subjectId, ca, exam }] }
 * Only the subjects named change, so two people editing different subjects
 * don't undo each other.
 *
 * A dropped subject loses the pupil's mark for it in the current term, so it
 * leaves their report sheet (as the Term scores "Takes it" box does). If
 * there are such marks and they aren't exactly the ones in confirmedMarks
 * (what the person was shown and agreed to), nothing is saved: the answer is
 * 409 with { termName, marks: SubjectMark[] } to ask first. Marks from other
 * terms stay.
 */
export async function PUT(req: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const student = await getStudentById(id);
    if (!student) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }
    await assertCanEditStudent(student.classId);

    const body = await req.json().catch(() => null);
    const drop = ids(body?.drop);
    const take = ids(body?.take);
    if (!drop || !take || drop.some((sid) => take.includes(sid))) {
      return NextResponse.json({ error: "drop and take must be arrays of different subjects" }, { status: 400 });
    }
    const term = await getCurrentTerm();
    const marks = term ? await marksInSubjects(id, term.id, drop) : [];
    const confirmed: unknown[] = Array.isArray(body?.confirmedMarks) ? body.confirmedMarks : [];
    const agreed =
      marks.length === confirmed.length &&
      marks.every((m) =>
        confirmed.some((c) => {
          const x = c as Record<string, unknown> | null;
          return x?.subjectId === m.subjectId && (x?.ca ?? null) === m.ca && (x?.exam ?? null) === m.exam;
        })
      );
    if (marks.length > 0 && !agreed) {
      return NextResponse.json({ error: "Saving would delete marks", termName: term!.name, marks }, { status: 409 });
    }
    await removeStudentExemptions(id, take);
    // With no current term there are no this-term marks to remove.
    if (term) await dropSubjects(id, term.id, drop);
    else await addStudentExemptions(id, drop);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
