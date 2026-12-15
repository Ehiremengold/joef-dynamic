import "server-only";
import { serviceClient } from "@/lib/supabase/server";
import { countTermMarks, inReportOrder } from "@/lib/termMarks";
import { CA_MAX, EXAM_MAX, type ClassName, type Term } from "@/lib/types";
import { printedClassLabelOfRow } from "./classes";
import { scoreMarks, type ScoreMark } from "./scoreRows";
import { classTermStudentIds } from "./termReports";

type Row = Record<string, unknown>;

/** One pupil's mark in one subject. Null parts were not entered (they count as 0). */
export type BroadsheetMark = { ca: number | null; exam: number | null; total: number; percent: number };

export type BroadsheetRow = {
  studentId: string;
  fullName: string;
  admissionNumber: string;
  /** By subject id. A subject missing here has no mark (not entered, or not taken). */
  marks: Record<string, BroadsheetMark>;
  obtained: number;
  obtainable: number;
  /** Overall percentage, counted as on their report sheet; null with no marks at all. */
  overall: number | null;
  /** 1 is top; pupils on the same overall (to two decimals, as printed) share a place. Null with no marks. */
  position: number | null;
};

/** A class's results for one term, every pupil in every subject: what the broadsheet prints. */
export type Broadsheet = {
  classLabel: string;
  level: ClassName;
  termName: Term["name"];
  sessionName: string;
  /** What CA and exam are out of, as on the class's marks (the key under the table). */
  caMax: number;
  examMax: number;
  /** In report-sheet order. */
  subjects: { id: string; name: string }[];
  /** A to Z by name. */
  rows: BroadsheetRow[];
  /** Pupils with marks in the class that term, and their average overall: the figures printed on report sheets. */
  pupilsInClass: number;
  classAverage: number | null;
};

/** Equal when they print the same to two decimals. */
const hundredths = (n: number) => Math.round(n * 100);

/**
 * The broadsheet for a class and term. The pupils are the ones on its report
 * cards and score sheets for the term (classTermStudentIds), and the marks
 * are the ones recorded under this class that term, so a pupil who moved
 * class mid-term shows only what they sat here. Null if the class or term
 * doesn't exist.
 */
export async function getBroadsheet(classId: string, termId: string): Promise<Broadsheet | null> {
  const supa = serviceClient();
  const [{ data: cls }, { data: term }, { data: offered }, { data: summary, error: summaryError }, ids, scores] = await Promise.all([
    supa.from("classes").select("level, arm, campuses(name)").eq("id", classId).maybeSingle(),
    supa.from("terms").select("name, academic_sessions(name)").eq("id", termId).maybeSingle(),
    supa.from("class_subjects").select("subject_id, position, subjects(name)").eq("class_id", classId),
    supa.from("term_class_summary").select("students, average_percent").eq("class_id", classId).eq("term_id", termId).maybeSingle(),
    classTermStudentIds(classId, termId),
    scoreMarks({ termId, classId }),
  ]);
  if (summaryError) throw new Error(summaryError.message);
  if (!cls || !term) return null;
  const { data: students } = ids.length
    ? await supa.from("students").select("id, full_name, admission_number").in("id", ids).order("full_name")
    : { data: [] as Row[] };

  // The class's subjects in report order, then any other subject marked under the class (one it no longer takes), A to Z.
  const subjectName = (r: Row) => ((r.subjects as Row | null)?.name as string | undefined) ?? "Subject";
  const placed = new Map((offered ?? []).map((r) => [r.subject_id as string, { name: subjectName(r), position: (r.position as number | null) ?? Infinity }]));
  for (const s of scores) if (!placed.has(s.subjectId)) placed.set(s.subjectId, { name: s.subjectName, position: Infinity });
  const subjects = [...placed]
    .map(([id, p]) => ({ id, ...p }))
    .sort(inReportOrder)
    .map(({ id, name }) => ({ id, name }));

  const maxima = scores[0] ?? { caMax: CA_MAX, examMax: EXAM_MAX };
  const scoresFor = new Map<string, ScoreMark[]>();
  for (const s of scores) scoresFor.set(s.studentId, [...(scoresFor.get(s.studentId) ?? []), s]);

  const rows: BroadsheetRow[] = (students ?? []).map((s) => {
    const own = scoresFor.get(s.id as string) ?? [];
    // Out of what their report sheet uses: their first mark's CA and exam maximums.
    const counted = countTermMarks(own, own[0] ?? maxima);
    return {
      studentId: s.id as string,
      fullName: s.full_name as string,
      admissionNumber: s.admission_number as string,
      marks: Object.fromEntries(counted.rows.map(({ subjectId, ca, exam, total, percent }) => [subjectId, { ca, exam, total, percent }])),
      obtained: counted.obtained,
      obtainable: counted.obtainable,
      overall: counted.overall,
      position: null,
    };
  });

  // Places by overall: equal overalls share a place (1, 2, 2, 4).
  const ranked = rows.filter((r) => r.overall !== null).sort((a, b) => b.overall! - a.overall!);
  ranked.forEach((r, i) => {
    const prev = ranked[i - 1];
    r.position = prev && hundredths(prev.overall!) === hundredths(r.overall!) ? prev.position : i + 1;
  });

  return {
    classLabel: printedClassLabelOfRow(cls as Row),
    level: cls.level as ClassName,
    termName: term.name as Term["name"],
    sessionName: ((term.academic_sessions as unknown as Row | null)?.name as string | undefined) ?? "",
    caMax: maxima.caMax,
    examMax: maxima.examMax,
    subjects,
    rows,
    pupilsInClass: (summary?.students as number | undefined) ?? 0,
    classAverage: summary ? Number(summary.average_percent) : null,
  };
}
