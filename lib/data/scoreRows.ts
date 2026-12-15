import "server-only";
import { serviceClient } from "@/lib/supabase/server";
import { markOrNull } from "@/lib/termMarks";

type Row = Record<string, unknown>;

/** Which term_scores rows to read: a term's, for a class and/or some pupils. */
export type ScoreFilter = { termId: string; classId?: string; studentIds?: string[] };

/** Where a pupil's mark was recorded. */
export type ScorePlace = { studentId: string; classId: string | null };

/** A pupil's mark in one subject, with what each part is out of. Null parts were not entered. */
export type ScoreMark = ScorePlace & {
  subjectId: string;
  subjectName: string;
  ca: number | null;
  exam: number | null;
  caMax: number;
  examMax: number;
};

/** Pupil ids per request: a test's hundreds of takers would make one request's address too long. */
const IDS_PER_REQUEST = 150;

/**
 * Every term_scores row matching `filter`: a class's scores can pass
 * Supabase's 1000-row cap, so it reads a page at a time (and a long list of
 * pupils a slice at a time).
 */
async function readScoreRows(filter: ScoreFilter, columns: string): Promise<Row[]> {
  const ids = filter.studentIds;
  if (ids && ids.length > IDS_PER_REQUEST) {
    const slices: Row[][] = [];
    for (let i = 0; i < ids.length; i += IDS_PER_REQUEST) {
      slices.push(await readScoreRows({ ...filter, studentIds: ids.slice(i, i + IDS_PER_REQUEST) }, columns));
    }
    return slices.flat();
  }
  const rows: Row[] = [];
  for (let from = 0; ; from += 1000) {
    let q = serviceClient().from("term_scores").select(columns).eq("term_id", filter.termId);
    if (filter.classId) q = q.eq("class_id", filter.classId);
    if (ids) q = q.in("student_id", ids);
    const { data, error } = await q.order("id").range(from, from + 999);
    if (error) throw new Error(error.message);
    // The columns are chosen at runtime, so the row type can't be inferred.
    rows.push(...((data ?? []) as unknown as Row[]));
    if (!data || data.length < 1000) return rows;
  }
}

/** Where each matching mark was recorded (which class, whose). */
export async function scorePlaces(filter: ScoreFilter): Promise<ScorePlace[]> {
  return (await readScoreRows(filter, "student_id, class_id")).map((r) => ({
    studentId: r.student_id as string,
    classId: (r.class_id as string | null) ?? null,
  }));
}

/** The matching marks themselves, with each subject's name. */
export async function scoreMarks(filter: ScoreFilter): Promise<ScoreMark[]> {
  const rows = await readScoreRows(filter, "student_id, class_id, subject_id, ca_score, exam_score, ca_max, exam_max, subjects(name)");
  return rows.map((r) => ({
    studentId: r.student_id as string,
    classId: (r.class_id as string | null) ?? null,
    subjectId: r.subject_id as string,
    subjectName: ((r.subjects as Row | null)?.name as string | undefined) ?? "Subject",
    ca: markOrNull(r.ca_score),
    exam: markOrNull(r.exam_score),
    caMax: Number(r.ca_max),
    examMax: Number(r.exam_max),
  }));
}
