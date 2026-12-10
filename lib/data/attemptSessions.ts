import "server-only";
import { serviceClient } from "@/lib/supabase/server";
import { missingColumn } from "./missingColumn";
import type { AttemptSession, Exam, TakerSession } from "@/lib/types";

type Row = Record<string, unknown>;

/**
 * Grace after the deadline in which a submit still counts as "on time". Covers
 * a slow network on the final POST, not a taker who wandered off.
 */
export const SUBMIT_GRACE_SECONDS = 60;

function mapSession(r: Row): AttemptSession {
  return {
    id: r.id as string,
    examId: r.exam_id as string,
    studentId: (r.student_id as string | null) ?? null,
    candidateId: (r.candidate_id as string | null) ?? null,
    takerName: r.taker_name as string,
    answers: (r.answers as (number | null)[]) ?? [],
    startedAt: r.started_at as string,
    extraSeconds: (r.extra_seconds as number) ?? 0,
    lastSeenAt: r.last_seen_at as string,
    leftCount: (r.left_count as number | null) ?? 0,
    awaySeconds: (r.away_seconds as number | null) ?? 0,
  };
}

/** Wall-clock end of a sitting, in epoch ms. The clock never pauses. */
export function deadlineMs(session: AttemptSession, exam: Exam): number {
  const byDuration = Date.parse(session.startedAt) + exam.durationMins * 60_000 + session.extraSeconds * 1000;
  // A scheduled exam ends for everyone at its closing time: someone who
  // started late gets less time, not a sitting that runs past the close.
  // Extra time a teacher granted still counts on top.
  if (!exam.closesAt) return byDuration;
  return Math.min(byDuration, Date.parse(exam.closesAt) + session.extraSeconds * 1000);
}

/** Whole seconds left, floored at zero. */
export function secondsLeft(session: AttemptSession, exam: Exam): number {
  return Math.max(0, Math.round((deadlineMs(session, exam) - Date.now()) / 1000));
}

export function isExpired(session: AttemptSession, exam: Exam): boolean {
  return Date.now() > deadlineMs(session, exam) + SUBMIT_GRACE_SECONDS * 1000;
}

function takerColumn(taker: TakerSession) {
  return taker.kind === "student"
    ? { student_id: taker.id, candidate_id: null }
    : { student_id: null, candidate_id: taker.id };
}

export async function getSession(
  examId: string,
  taker: TakerSession
): Promise<AttemptSession | null> {
  const col = taker.kind === "student" ? "student_id" : "candidate_id";
  const { data } = await serviceClient()
    .from("attempt_sessions")
    .select("*")
    .eq("exam_id", examId)
    .eq(col, taker.id)
    .maybeSingle();
  return data ? mapSession(data) : null;
}

/**
 * Resume the taker's sitting, or start the clock if this is their first look at
 * the exam. Racing tabs both land on the same row thanks to the partial unique
 * index — the insert conflicts and we re-read rather than restarting the clock.
 */
export async function startOrResume(
  exam: Exam,
  taker: TakerSession
): Promise<AttemptSession> {
  const existing = await getSession(exam.id, taker);
  if (existing) return existing;

  const { data, error } = await serviceClient()
    .from("attempt_sessions")
    .insert({
      exam_id: exam.id,
      ...takerColumn(taker),
      taker_name: taker.name,
      answers: exam.questions.map(() => null),
    })
    .select("*")
    .single();

  if (error) {
    // 23505 = unique_violation → a parallel tab created it first.
    if ((error as { code?: string }).code === "23505") {
      const raced = await getSession(exam.id, taker);
      if (raced) return raced;
    }
    throw new Error(error.message);
  }
  return mapSession(data);
}

/** How often, and how long in all, the pupil has left the test: as the browser reports it. */
export type AwayReport = { leftCount: number; awaySeconds: number };

/**
 * What the browser reports about leaving the test, made safe: whole numbers,
 * never lower than already recorded (so they only go up), and never more
 * time away than the sitting has lasted.
 */
export function awayFrom(session: AttemptSession, body: unknown): AwayReport {
  const b = (body ?? {}) as { leftCount?: unknown; awaySeconds?: unknown };
  const whole = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0);
  const lasted = Math.max(0, Math.floor((Date.now() - Date.parse(session.startedAt)) / 1000));
  return {
    leftCount: Math.max(session.leftCount, Math.min(whole(b.leftCount), 10_000)),
    awaySeconds: Math.max(session.awaySeconds, Math.min(whole(b.awaySeconds), lasted)),
  };
}

/**
 * Autosave. Answers are normalised against the exam so a stale tab can't
 * grow the array; the leaving counts only go up (see awayFrom).
 */
export async function saveAnswers(
  session: AttemptSession,
  exam: Exam,
  answers: unknown,
  away: AwayReport
): Promise<(number | null)[]> {
  const normalised = exam.questions.map((_, i) => {
    const a = Array.isArray(answers) ? answers[i] : null;
    return Number.isInteger(a) ? (a as number) : null;
  });
  const saved = { answers: normalised, last_seen_at: new Date().toISOString() };
  let { error } = await serviceClient()
    .from("attempt_sessions")
    .update({ ...saved, left_count: away.leftCount, away_seconds: away.awaySeconds })
    .eq("id", session.id);
  // Before migration 0024 there is nowhere to keep the leaving counts: never
  // lose a pupil's answers over that.
  if (missingColumn(error, /left_count|away_seconds/)) {
    ({ error } = await serviceClient().from("attempt_sessions").update(saved).eq("id", session.id));
  }
  if (error) throw new Error(error.message);
  return normalised;
}

export async function deleteSession(sessionId: string): Promise<void> {
  await serviceClient().from("attempt_sessions").delete().eq("id", sessionId);
}

/** Staff: every sitting currently in flight for an exam. */
export async function listSessionsForExam(
  examId: string
): Promise<AttemptSession[]> {
  const { data } = await serviceClient()
    .from("attempt_sessions")
    .select("*")
    .eq("exam_id", examId)
    .order("started_at", { ascending: true });
  return (data ?? []).map(mapSession);
}

/** Staff override: hand back time lost to a genuine outage. */
export async function grantExtraSeconds(
  sessionId: string,
  seconds: number
): Promise<void> {
  const { data } = await serviceClient()
    .from("attempt_sessions")
    .select("extra_seconds")
    .eq("id", sessionId)
    .maybeSingle();
  if (!data) throw new Error("That sitting has already finished");
  const next = Math.max(0, ((data.extra_seconds as number) ?? 0) + seconds);
  const { error } = await serviceClient()
    .from("attempt_sessions")
    .update({ extra_seconds: next })
    .eq("id", sessionId);
  if (error) throw new Error(error.message);
}
