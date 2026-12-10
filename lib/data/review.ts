import "server-only";
import { listAttempts } from "./attempts";
import { percent, toAttemptQuestion } from "@/lib/results";
import { orderSeed, sittingOrder, type SittingOrder } from "@/lib/shuffle";
import type { AnswerReview, Attempt, AttemptQuestion, Exam, ExamAnalysis } from "@/lib/types";

/** The order the pupil saw this result's questions and options in (see reviewOf). */
function seenOrder(attempt: Attempt, exam: Exam | null, questions: AttemptQuestion[]): SittingOrder {
  const takerId = attempt.studentId ?? attempt.candidateId;
  if (exam && takerId && attempt.startedAt) {
    return sittingOrder({ questions, shuffleQuestions: exam.shuffleQuestions, shuffleOptions: exam.shuffleOptions }, orderSeed(exam.id, takerId));
  }
  return { questions: questions.map((_, i) => i), options: questions.map((q) => q.options.map((_, i) => i)) };
}

/**
 * A result question by question. It is marked against the copy of the
 * questions kept with it, or for an older result (before 0020) against
 * `exam`'s questions as they are now; with neither, it has no questions.
 *
 * It is shown in the order the pupil saw (lib/shuffle), questions and
 * options, each question saying its number on the test. A result from
 * before shuffling (no start time recorded, 0024) or of a deleted test
 * keeps the test's own order. If a teacher changed the test's shuffle
 * settings since, the order is worked out from the settings as they are now.
 */
export function reviewOf(attempt: Attempt, exam: Exam | null): AnswerReview {
  const questions = attempt.questions ?? (exam?.questions ?? []).map(toAttemptQuestion);
  const order = seenOrder(attempt, exam, questions);
  return {
    attemptId: attempt.id,
    examTitle: attempt.examTitle,
    takerName: attempt.takerName,
    className: attempt.className,
    score: attempt.score,
    total: attempt.total,
    submittedAt: attempt.submittedAt,
    items: order.questions.map((qi) => {
      const q = questions[qi];
      const options = order.options[qi];
      // A question it has no answer for (the exam grew since) counts as unanswered.
      const chosen = attempt.answers[qi];
      return {
        text: q.text,
        options: options.map((oi) => q.options[oi]),
        correctIndex: options.indexOf(q.correctIndex),
        chosen: Number.isInteger(chosen) ? options.indexOf(chosen as number) : null,
        testNumber: qi + 1,
      };
    }),
    source: attempt.questions ? "snapshot" : "current",
  };
}

/**
 * Whether a student may look through their own result. While the exam
 * exists, only once the teacher has opened its answers (reviewOpen), so the
 * first to finish can't pass them on. Once the exam has been deleted there
 * is nothing left to protect: yes, if the result kept its questions.
 */
export const studentMayReview = (attempt: Pick<Attempt, "questions" | "examId">, exam: Pick<Exam, "reviewOpen"> | null): boolean =>
  exam ? exam.reviewOpen : attempt.questions !== null;

/** How everyone did on an exam: the spread of scores, and each student's result, best first. */
export async function analyseExam(exam: Exam): Promise<ExamAnalysis> {
  const attempts = await listAttempts({ examId: exam.id });
  const scores = attempts.map((a) => percent(a.score, a.total));
  return {
    sat: attempts.length,
    average: scores.length ? Math.round(scores.reduce((x, y) => x + y, 0) / scores.length) : null,
    highest: scores.length ? Math.max(...scores) : null,
    lowest: scores.length ? Math.min(...scores) : null,
    results: attempts
      .map(({ id, takerName, className, score, total, submittedAt }) => ({ id, takerName, className, score, total, submittedAt }))
      .sort((x, y) => percent(y.score, y.total) - percent(x.score, x.total) || x.takerName.localeCompare(y.takerName)),
  };
}
