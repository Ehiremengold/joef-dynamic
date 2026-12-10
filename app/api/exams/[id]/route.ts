import { NextRequest, NextResponse } from "next/server";
import { maySetTestFor, requireExamAccess } from "@/lib/access";
import { errorResponse } from "@/lib/api";
import { AuthError, currentStaff, requireStaff } from "@/lib/auth/staff";
import { examAccess } from "@/lib/roles";
import { getTakerSession } from "@/lib/auth/session";
import { activeAfterScheduleChange } from "@/lib/examSchedule";
import { plainText } from "@/lib/richText";
import { CLASSES, type ClassName } from "@/lib/types";
import {
  deleteExam,
  getExam,
  isOpen,
  questionsChanged,
  saveQuestions,
  toPublicExam,
  updateExamMeta,
} from "@/lib/data/exams";

type Params = { params: Promise<{ id: string }> };

/** GET one exam — staff get full, takers get an open exam with answers stripped. */
export async function GET(req: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const exam = await getExam(id);
    if (!exam) {
      return NextResponse.json({ error: "Exam not found" }, { status: 404 });
    }

    const staff = await currentStaff();
    if (staff) {
      // Someone else's test reads as missing (a teacher sees only their own).
      requireExamAccess(staff, exam);
      return NextResponse.json({ exam });
    }

    const taker = await getTakerSession();
    const allowed =
      taker &&
      ((taker.kind === "candidate" && exam.type === "entrance") ||
        (taker.kind === "student" &&
          exam.type === "class" &&
          exam.className === taker.className));
    if (!allowed || !isOpen(exam)) {
      return NextResponse.json({ error: "Exam not available" }, { status: 403 });
    }
    return NextResponse.json({ exam: toPublicExam(exam) });
  } catch (e) {
    return errorResponse(e);
  }
}

/**
 * PUT /api/exams/:id — Partial: { title?, className?, durationMins?, active?, opensAt?, closesAt?, reviewOpen?,
 *   shuffleQuestions?, shuffleOptions?, questions?, expectedQuestionIds? }.
 * Questions are validated and replaced wholesale; existing ones are sent back
 * with their id. expectedQuestionIds (the ids the screen showed) makes a save
 * from an out-of-date screen fail with 409 instead of overwriting newer
 * questions. A teacher can only change their own exams. An admin can
 * change anyone's, except that removing questions from someone else's exam
 * needs a super admin's approval (a deletion request).
 */
export async function PUT(req: NextRequest, { params }: Params) {
  try {
    const staff = await requireStaff();
    const { id } = await params;
    const exam = await getExam(id);
    // Someone else's test reads as missing: a teacher only reaches their own,
    // so "view" access never gets this far.
    requireExamAccess(staff, exam);
    const access = examAccess(staff, exam);
    const body = await req.json().catch(() => null);
    if (!body) {
      return NextResponse.json({ error: "Invalid body" }, { status: 400 });
    }
    // Checked before anything is saved: a teacher moves a test only to a class they teach in.
    if (
      body.className !== undefined &&
      body.className !== exam.className &&
      CLASSES.includes(body.className) &&
      !(await maySetTestFor(staff, exam.type, body.className))
    ) {
      throw new AuthError(`You can only set tests for classes you teach. Ask an admin to make you a class or subject teacher in ${body.className}.`, 403);
    }
    // The question ids the person's screen showed, in order. A screen loaded
    // before this check existed sends none, and is saved as before.
    let expectedIds: string[] | null = null;
    if (Array.isArray(body.questions) && body.expectedQuestionIds !== undefined) {
      if (!Array.isArray(body.expectedQuestionIds) || !body.expectedQuestionIds.every((x: unknown) => typeof x === "string")) {
        return NextResponse.json({ error: "Invalid expectedQuestionIds" }, { status: 400 });
      }
      expectedIds = body.expectedQuestionIds;
      // Checked first, so an out-of-date screen is told that, not that it is
      // removing someone's questions. saveQuestions checks again, atomically.
      const now = exam.questions.map((q) => q.id);
      if (now.length !== expectedIds!.length || now.some((id, i) => id !== expectedIds![i])) {
        throw questionsChanged(now.length);
      }
    }
    if (access === "contribute" && Array.isArray(body.questions)) {
      const kept = new Set(body.questions.map((q: { id?: unknown }) => q?.id).filter(Boolean));
      if (exam.questions.some((q) => !kept.has(q.id))) {
        throw new AuthError(
          "Removing a question from someone else's exam needs a super admin's approval. Use Request removal",
          403
        );
      }
    }

    if (Array.isArray(body.questions)) {
      const cleaned = [];
      for (const q of body.questions) {
        const options = Array.isArray(q.options)
          ? q.options.map((o: unknown) => String(o ?? "").trim().normalize("NFC")).filter((o: string) => plainText(o).trim())
          : [];
        const correctIndex = Number(q.correctIndex);
        if (
          typeof q.text !== "string" ||
          // Bold/underline marks alone (lib/richText) aren't a question.
          !plainText(q.text).trim() ||
          options.length < 2 ||
          !Number.isInteger(correctIndex) ||
          correctIndex < 0 ||
          correctIndex >= options.length
        ) {
          return NextResponse.json(
            {
              error:
                "Each question needs text, at least 2 options and a valid correct answer",
            },
            { status: 400 }
          );
        }
        cleaned.push({ text: q.text.trim().normalize("NFC"), options, correctIndex });
      }
      await saveQuestions(id, cleaned, expectedIds);
    }

    // A class test can move to another class; an entrance test has none.
    let className: ClassName | undefined;
    if (body.className !== undefined) {
      if (exam.type !== "class" || !CLASSES.includes(body.className)) {
        return NextResponse.json({ error: "Choose a valid class" }, { status: 400 });
      }
      className = body.className;
    }

    // The schedule: both times are optional; null clears one.
    const time = (v: unknown): string | null | undefined | false => {
      if (v === undefined) return undefined;
      if (v === null || v === "") return null;
      const t = Date.parse(String(v));
      return Number.isNaN(t) ? false : new Date(t).toISOString();
    };
    const opensAt = time(body.opensAt);
    const closesAt = time(body.closesAt);
    if (opensAt === false || closesAt === false) {
      return NextResponse.json({ error: "Enter a valid date and time" }, { status: 400 });
    }
    // A new date and time switches the test on (below), so one already past
    // would open it this minute while the teacher thinks it opens later.
    // A couple of minutes' grace: the picker only goes to the minute.
    if (opensAt && opensAt !== exam.opensAt && Date.parse(opensAt) < Date.now() - 2 * 60_000) {
      return NextResponse.json(
        { error: "That date and time has already passed. Pick one still to come, or tick the switch to open the test now." },
        { status: 400 }
      );
    }
    const effectiveOpens = opensAt === undefined ? exam.opensAt : opensAt;
    const effectiveCloses = closesAt === undefined ? exam.closesAt : closesAt;
    if (effectiveOpens && effectiveCloses && Date.parse(effectiveCloses) <= Date.parse(effectiveOpens)) {
      return NextResponse.json({ error: "The closing time must be after the opening time" }, { status: 400 });
    }

    await updateExamMeta(id, {
      opensAt,
      closesAt,
      title: typeof body.title === "string" && body.title.trim() ? body.title.trim() : undefined,
      className,
      durationMins:
        body.durationMins !== undefined
          ? Math.max(1, Math.min(180, Number(body.durationMins) || exam.durationMins))
          : undefined,
      active: typeof body.active === "boolean" ? body.active : activeAfterScheduleChange(exam, opensAt),
      reviewOpen: typeof body.reviewOpen === "boolean" ? body.reviewOpen : undefined,
      shuffleQuestions: typeof body.shuffleQuestions === "boolean" ? body.shuffleQuestions : undefined,
      shuffleOptions: typeof body.shuffleOptions === "boolean" ? body.shuffleOptions : undefined,
    });

    const updated = await getExam(id);
    return NextResponse.json({ exam: updated });
  } catch (e) {
    return errorResponse(e);
  }
}

/** DELETE /api/exams/:id — the exam's creator or a super admin. Admins send a deletion request instead. */
export async function DELETE(req: NextRequest, { params }: Params) {
  try {
    const staff = await requireStaff();
    const { id } = await params;
    const exam = await getExam(id);
    requireExamAccess(staff, exam);
    if (examAccess(staff, exam) !== "manage") {
      throw new AuthError("Deleting someone else's exam needs a super admin's approval. Use Request deletion", 403);
    }
    await deleteExam(id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
