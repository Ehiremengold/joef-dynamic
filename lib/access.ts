import "server-only";
import { AuthError } from "@/lib/auth/staff";
import { classForTerm } from "@/lib/data/termReports";
import { serviceClient } from "@/lib/supabase/server";
import { isAdmin } from "@/lib/roles";
import type { Class, ClassName, Exam, Staff, Student } from "@/lib/types";

/**
 * Who may do what, beyond "is staff". Admins (and super admins) may do
 * everything here. For teachers:
 *
 *  - A class teacher looks after their class: its attendance, report-card
 *    comments, its pupils' records (report sheets, transcripts, PINs).
 *  - A subject teacher enters the term scores of the subjects they are
 *    assigned in each class (Classes tab). While a subject has no subject
 *    teacher yet, the class teacher enters it, so marking never stops
 *    while assignments are being made.
 *  - A teacher sees and changes only the tests they made, and only those
 *    tests' results; other teachers' questions and answers stay hidden.
 *  - Promotion, moving pupils between classes, and deactivating them are
 *    for admins only.
 */
type Who = Pick<Staff, "id" | "role">;

/** May enter (and see) this subject's term scores in this class. */
export function mayMarkSubject(staff: Who, cls: Pick<Class, "classTeacherId">, subjectTeacherId: string | null): boolean {
  if (isAdmin(staff.role)) return true;
  if (subjectTeacherId) return subjectTeacherId === staff.id;
  return cls.classTeacherId === staff.id;
}

/** The classes a teacher teaches in: as class teacher, or as a subject teacher. */
export async function teachingClassIds(staffId: string): Promise<Set<string>> {
  const supa = serviceClient();
  const [{ data: own, error: e1 }, { data: subjects, error: e2 }] = await Promise.all([
    supa.from("classes").select("id").eq("class_teacher_id", staffId),
    supa.from("class_subjects").select("class_id").eq("teacher_id", staffId),
  ]);
  if (e1) throw new Error(e1.message);
  if (e2) throw new Error(e2.message);
  return new Set([...(own ?? []).map((r) => r.id as string), ...(subjects ?? []).map((r) => r.class_id as string)]);
}

/** May see and use this test (its questions, answers, sittings and results): admins, and whoever made it. */
export function mayOpenExam(staff: Who, exam: Pick<Exam, "createdBy">): boolean {
  return isAdmin(staff.role) || exam.createdBy === staff.id;
}

/**
 * Throws unless the staff member may open this test. Someone else's test
 * reads the same as a missing one, so its existence isn't given away.
 */
export function requireExamAccess(staff: Who, exam: Pick<Exam, "createdBy"> | null): asserts exam is Pick<Exam, "createdBy"> {
  if (!exam || !mayOpenExam(staff, exam)) throw new AuthError("Exam not found", 404);
}

/** The tests a teacher made (null for an admin, who may see every test). */
export async function ownExamIds(staff: Who): Promise<Set<string> | null> {
  if (isAdmin(staff.role)) return null;
  const { data, error } = await serviceClient().from("exams").select("id").eq("created_by", staff.id);
  if (error) throw new Error(error.message);
  return new Set((data ?? []).map((r) => r.id as string));
}

/** May see a class's reports and print its documents (report cards, broadsheet): admins, and its class teacher. */
export function mayManageClass(staff: Who, cls: Pick<Class, "classTeacherId">): boolean {
  return isAdmin(staff.role) || cls.classTeacherId === staff.id;
}

/** May look after this pupil's records (report sheets, transcript, PIN): admins, and their class teacher. */
export async function mayManageStudent(staff: Who, student: Pick<Student, "classId">): Promise<boolean> {
  if (isAdmin(staff.role)) return true;
  if (!student.classId) return false;
  const { data, error } = await serviceClient().from("classes").select("class_teacher_id").eq("id", student.classId).maybeSingle();
  if (error) throw new Error(error.message);
  return data?.class_teacher_id === staff.id;
}

/**
 * May see a pupil's results for a term (report sheet, the marks on Report
 * cards): whoever looks after them now, and the class teacher of the class
 * they sat in that term, who still lists them on that term's report cards
 * after they move class.
 */
export async function mayManageStudentForTerm(staff: Who, student: Pick<Student, "id" | "classId">, termId: string): Promise<boolean> {
  if (await mayManageStudent(staff, student)) return true;
  const thenClassId = await classForTerm(student.id, termId, student.classId);
  if (!thenClassId || thenClassId === student.classId) return false;
  return mayManageStudent(staff, { classId: thenClassId });
}

/** May see this result (slip, answers): admins; and whoever made the test (not once it's deleted). */
export async function mayOpenAttempt(staff: Who, attempt: { examId: string | null }): Promise<boolean> {
  if (isAdmin(staff.role)) return true;
  if (!attempt.examId) return false;
  const { data, error } = await serviceClient().from("exams").select("created_by").eq("id", attempt.examId).maybeSingle();
  if (error) throw new Error(error.message);
  return data?.created_by === staff.id;
}

/**
 * May set a class test for this level: an admin, any level; a teacher, a
 * level they teach in (class or subject teacher) on some campus. Entrance
 * tests are admins' alone. So a teacher's test is only ever sat by pupils
 * they teach, and its results are theirs to see.
 */
export async function maySetTestFor(staff: Who, type: Exam["type"], level: ClassName | null): Promise<boolean> {
  if (isAdmin(staff.role)) return true;
  if (type !== "class" || !level) return false;
  const ids = [...(await teachingClassIds(staff.id))];
  if (ids.length === 0) return false;
  const { data, error } = await serviceClient().from("classes").select("id").in("id", ids).eq("level", level);
  if (error) throw new Error(error.message);
  return (data ?? []).length > 0;
}
