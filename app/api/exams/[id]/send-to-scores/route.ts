import { NextRequest, NextResponse } from "next/server";
import { ConflictError, errorResponse } from "@/lib/api";
import { AuthError, requireStaff } from "@/lib/auth/staff";
import { applyCbtTransfer, planCbtTransfer, type ScorePart } from "@/lib/data/cbtTransfer";
import { listClasses, subjectTeachersByClass } from "@/lib/data/classes";
import { mayMarkSubject, requireExamAccess } from "@/lib/access";
import { getExam } from "@/lib/data/exams";
import { listSubjects } from "@/lib/data/subjects";
import { getTermById } from "@/lib/data/terms";
import { isAdmin } from "@/lib/roles";

type Params = { params: Promise<{ id: string }> };
type Options = { termId: string; subjectId: string; part: ScorePart; overwrite: boolean; wholeMarks: boolean };

/**
 * Who may put this exam's results on the term sheet, and what it would do.
 * The same rules as entering term scores (lib/access): for each class, the
 * chosen subject's teacher there, or the class teacher while it has none;
 * an admin, for anyone. A teacher sends only tests they made. Students
 * count in the class they sat in that term. Any term.
 */
async function prepare(examId: string, o: Options) {
  const staff = await requireStaff();
  const [exam, term, classes, subjects] = await Promise.all([
    getExam(examId),
    o.termId ? getTermById(o.termId) : null,
    listClasses(),
    listSubjects(),
  ]);
  // Someone else's test reads as missing (a teacher sends only their own).
  requireExamAccess(staff, exam);
  if (exam.type !== "class") throw new AuthError("Only class tests go on term scores", 400);
  if (!term) throw new AuthError("Choose a term", 400);
  const subject = subjects.find((s) => s.id === o.subjectId);
  if (!subject) throw new AuthError("Choose a subject", 400);
  if (o.part !== "ca" && o.part !== "exam") throw new AuthError("Choose CA or exam", 400);

  const admin = isAdmin(staff.role);
  const teacherIn = await subjectTeachersByClass(subject.id);
  const mine = new Set(
    classes.filter((c) => teacherIn.has(c.id) && mayMarkSubject(staff, c, teacherIn.get(c.id) ?? null)).map((c) => c.id)
  );
  if (!admin && mine.size === 0) {
    throw new AuthError(
      `You can only send marks for subjects you teach. ${subject.name} isn't one of yours in any class (a class teacher can send it only while it has no subject teacher).`,
      403
    );
  }
  // Exams have no subject of their own, so catch the likely slip: a title
  // naming one subject sent into another.
  const title = exam.title.toLowerCase();
  const named = subjects.filter((s) => title.includes(s.name.toLowerCase()));
  const subjectWarning =
    named.length > 0 && !named.some((s) => s.id === subject.id)
      ? `This test's title mentions ${named.map((s) => s.name).join(" / ")}, but you chose ${subject.name}.`
      : null;

  const rows = await planCbtTransfer({ examId, ...o, allowedClassIds: admin ? null : mine });
  return { rows, subjectWarning };
}

const options = (get: (k: string) => unknown): Options => ({
  termId: String(get("termId") || ""),
  subjectId: String(get("subjectId") || ""),
  part: get("part") as ScorePart,
  overwrite: get("overwrite") === true || get("overwrite") === "1",
  wholeMarks: !(get("wholeMarks") === false || get("wholeMarks") === "0"),
});

/**
 * GET /api/exams/:id/send-to-scores?termId=&subjectId=&part=ca|exam&overwrite=1&wholeMarks=0
 * — the preview: every student's mark and what would happen. Writes nothing.
 */
export async function GET(req: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const sp = new URL(req.url).searchParams;
    return NextResponse.json(await prepare(id, options((k) => sp.get(k))));
  } catch (e) {
    return errorResponse(e);
  }
}

/**
 * POST /api/exams/:id/send-to-scores — save it: { termId, subjectId, part,
 * overwrite, wholeMarks } → { rows, saved }. Only add/replace rows are written.
 */
export async function POST(req: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const body = (await req.json().catch(() => null)) ?? {};
    const o = options((k) => body[k]);
    const plan = await prepare(id, o);
    let saved: number;
    try {
      saved = await applyCbtTransfer({ termId: o.termId, subjectId: o.subjectId, part: o.part, rows: plan.rows });
    } catch (e) {
      if (e instanceof ConflictError) {
        throw new ConflictError("Someone saved some of these marks while you were sending. Nothing was saved: check the marks and send again.");
      }
      throw e;
    }
    return NextResponse.json({ ...plan, saved });
  } catch (e) {
    return errorResponse(e);
  }
}
