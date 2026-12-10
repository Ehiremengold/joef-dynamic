import "server-only";
import type { Attempt, AttemptSession, Exam, TakerSession } from "@/lib/types";
import { insertAttempt } from "@/lib/data/attempts";
import { awayFrom, deleteSession, type AwayReport } from "@/lib/data/attemptSessions";
import { toAttemptQuestion } from "@/lib/results";

/** May this taker sit this exam at all? */
export function canSit(exam: Exam, taker: TakerSession): boolean {
  if (taker.kind === "candidate") return exam.type === "entrance";
  return exam.type === "class" && exam.className === taker.className;
}

/**
 * Grade and record a finished sitting, then retire its in-progress session.
 * Marking always happens here, server-side, against the stored correct answers.
 * The sitting's record goes with the result: when it started, and how often
 * (and how long) the pupil left the test (`away`: what the browser last
 * reported, through awayFrom, so it only ever goes up).
 */
export async function finalizeAttempt(input: {
  exam: Exam;
  taker: TakerSession;
  answers: unknown;
  session?: AttemptSession | null;
  away?: AwayReport | null;
}): Promise<Attempt> {
  const { exam, taker, answers, session } = input;
  const away = input.away ?? (session ? awayFrom(session, null) : null);

  const marked: (number | null)[] = exam.questions.map((_, i) => {
    const a = Array.isArray(answers) ? answers[i] : null;
    return Number.isInteger(a) ? (a as number) : null;
  });
  const score = exam.questions.reduce(
    (acc, q, i) => acc + (marked[i] === q.correctIndex ? 1 : 0),
    0
  );

  const attempt = await insertAttempt({
    examId: exam.id,
    examTitle: exam.title,
    examType: exam.type,
    takerType: taker.kind,
    studentId: taker.kind === "student" ? taker.id : null,
    candidateId: taker.kind === "candidate" ? taker.id : null,
    takerName: taker.name,
    className: taker.kind === "student" ? taker.className : null,
    year: String(new Date().getFullYear()),
    answers: marked,
    score,
    total: exam.questions.length,
    // What was asked, as it was asked: the questions may be edited later.
    questions: exam.questions.map(toAttemptQuestion),
    startedAt: session?.startedAt ?? null,
    leftCount: away?.leftCount ?? null,
    awaySeconds: away?.awaySeconds ?? null,
  });

  if (session) await deleteSession(session.id);
  return attempt;
}

/** The shape the taker's browser gets back after a submit. */
export function submittedResult(attempt: Attempt) {
  return {
    id: attempt.id,
    examTitle: attempt.examTitle,
    studentName: attempt.takerName,
    score: attempt.score,
    total: attempt.total,
    submittedAt: attempt.submittedAt,
  };
}
