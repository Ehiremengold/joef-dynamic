import "server-only";
import { serviceClient } from "@/lib/supabase/server";
import type { Ratings, TermReport, TermReportRow } from "@/lib/reportCard";
import { scorePlaces } from "./scoreRows";

type Row = Record<string, unknown>;

export const TERM_REPORT_SELECT = "student_id, term_id, ratings, teacher_comment, signed_by";

/** A term_reports row (or none) as the report a teacher has written. */
export function mapTermReport(r: Row | undefined): TermReport {
  return {
    ratings: (r?.ratings as Ratings | undefined) ?? {},
    teacherComment: (r?.teacher_comment as string | null | undefined) ?? "",
    signedBy: (r?.signed_by as string | null | undefined) ?? null,
  };
}

/**
 * The class a student sat in for a term: the class on their scores for that
 * term, or — before any are entered — the class they are in today.
 */
export async function classForTerm(
  studentId: string,
  termId: string,
  currentClassId: string | null
): Promise<string | null> {
  const { data } = await serviceClient()
    .from("term_scores")
    .select("class_id")
    .eq("student_id", studentId)
    .eq("term_id", termId)
    .not("class_id", "is", null)
    .limit(1)
    .maybeSingle();
  return (data?.class_id as string | undefined) ?? currentClassId;
}

/**
 * For many students at once: the class each sat in for a term, the class on
 * their scores for it, or (before any are entered) the class they are in today.
 */
export async function classesForTerm(
  students: { id: string; classId: string | null }[],
  termId: string
): Promise<Map<string, string | null>> {
  const out = new Map(students.map((s) => [s.id, s.classId]));
  if (students.length === 0) return out;
  const scored = await scorePlaces({ termId, studentIds: students.map((s) => s.id) });
  for (const r of scored) if (r.classId) out.set(r.studentId, r.classId);
  return out;
}

/**
 * The students who were in a class for a term: everyone with scores in the
 * class for the term (whether active today or not), plus active students in
 * the class today who have no scores anywhere for the term yet. Shared by
 * report cards and term-score entry so both list the same children.
 */
export async function classTermStudentIds(classId: string, termId: string): Promise<string[]> {
  const supa = serviceClient();
  const [scoredRows, { data: current }] = await Promise.all([
    scorePlaces({ termId, classId }),
    supa.from("students").select("id").eq("class_id", classId).eq("active", true),
  ]);
  const scored = new Set(scoredRows.map((r) => r.studentId));
  const currentIds = (current ?? []).map((s) => s.id as string).filter((id) => !scored.has(id));
  const scoredElsewhere = new Set(
    currentIds.length ? (await scorePlaces({ termId, studentIds: currentIds })).map((r) => r.studentId) : []
  );
  return [...scored, ...currentIds.filter((id) => !scoredElsewhere.has(id))];
}

/** The students who were in a class for a term, each with what has been written for them. */
export async function listClassTermReports(classId: string, termId: string): Promise<TermReportRow[]> {
  const supa = serviceClient();
  const ids = await classTermStudentIds(classId, termId);
  if (ids.length === 0) return [];

  const [{ data: students }, { data: reports }] = await Promise.all([
    supa.from("students").select("id, full_name, admission_number").in("id", ids).order("full_name"),
    supa.from("term_reports").select(TERM_REPORT_SELECT).eq("term_id", termId).in("student_id", ids),
  ]);
  const byStudent = new Map((reports ?? []).map((r) => [r.student_id as string, r as Row]));

  return (students ?? []).map((s) => ({
    studentId: s.id as string,
    fullName: s.full_name as string,
    admissionNumber: s.admission_number as string,
    ...mapTermReport(byStudent.get(s.id as string)),
  }));
}

/** The name a saved report is signed with, or null when none is saved yet. */
export async function termReportSigner(studentId: string, termId: string): Promise<string | null> {
  const { data, error } = await serviceClient()
    .from("term_reports")
    .select("signed_by")
    .eq("student_id", studentId)
    .eq("term_id", termId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data?.signed_by as string | null | undefined) ?? null;
}

export async function saveTermReport(input: {
  studentId: string;
  termId: string;
  ratings: Ratings;
  teacherComment: string;
  signedBy: string;
  updatedBy: string;
}): Promise<void> {
  const { error } = await serviceClient()
    .from("term_reports")
    .upsert(
      {
        student_id: input.studentId,
        term_id: input.termId,
        ratings: input.ratings,
        teacher_comment: input.teacherComment || null,
        signed_by: input.signedBy,
        updated_by: input.updatedBy,
      },
      { onConflict: "student_id,term_id" }
    );
  if (error) throw new Error(error.message);
}
