import "server-only";
import { printedClassLabel } from "@/lib/classes";
import { serviceClient } from "@/lib/supabase/server";
import { CLASSES, type Class, type ClassName, type ClassSubject } from "@/lib/types";

type Row = Record<string, unknown>;

function mapClass(r: Row): Class {
  const campus = r.campuses as Row | null;
  const teacher = r.staff as Row | null;
  return {
    id: r.id as string,
    campusId: r.campus_id as string,
    campusName: campus?.name as string | undefined,
    level: r.level as ClassName,
    arm: (r.arm as string | null) ?? null,
    classTeacherId: (r.class_teacher_id as string | null) ?? null,
    classTeacherName: (teacher?.full_name as string | undefined) ?? null,
    subjectTeacherIds: [
      ...new Set(((r.class_subjects as Row[] | null) ?? []).map((cs) => cs.teacher_id as string | null).filter((x): x is string => !!x)),
    ],
    createdAt: r.created_at as string,
  };
}

const CLASS_SELECT = "*, campuses(name), staff(full_name), class_subjects(teacher_id)";

export async function listClasses(filter?: { campusId?: string }): Promise<Class[]> {
  let q = serviceClient()
    .from("classes")
    .select(CLASS_SELECT)
    .order("arm", { ascending: true });
  if (filter?.campusId) q = q.eq("campus_id", filter.campusId);
  const { data } = await q;
  // Levels sort by school order (KG1..SS3), which isn't alphabetical.
  return (data ?? [])
    .map(mapClass)
    .sort((a, b) => CLASSES.indexOf(a.level) - CLASSES.indexOf(b.level));
}

export async function getClassById(id: string): Promise<Class | null> {
  const { data } = await serviceClient()
    .from("classes")
    .select(CLASS_SELECT)
    .eq("id", id)
    .maybeSingle();
  return data ? mapClass(data) : null;
}

export async function createClass(input: {
  campusId: string;
  level: ClassName;
  arm: string | null;
  classTeacherId: string | null;
}): Promise<Class> {
  const { data, error } = await serviceClient()
    .from("classes")
    .insert({
      campus_id: input.campusId,
      level: input.level,
      arm: input.arm,
      class_teacher_id: input.classTeacherId,
    })
    .select(CLASS_SELECT)
    .single();
  if (error) {
    if ((error as { code?: string }).code === "23505") {
      throw new Error("That class/arm already exists on this campus");
    }
    throw new Error(error.message);
  }
  return mapClass(data);
}

export async function updateClass(
  id: string,
  patch: { arm?: string | null; classTeacherId?: string | null }
): Promise<Class | null> {
  const row: Row = {};
  if (patch.arm !== undefined) row.arm = patch.arm;
  if (patch.classTeacherId !== undefined) row.class_teacher_id = patch.classTeacherId;
  if (Object.keys(row).length === 0) return getClassById(id);

  const { data, error } = await serviceClient()
    .from("classes")
    .update(row)
    .eq("id", id)
    .select(CLASS_SELECT)
    .maybeSingle();
  if (error) {
    if ((error as { code?: string }).code === "23505") {
      throw new Error("That class/arm already exists on this campus");
    }
    throw new Error(error.message);
  }
  return data ? mapClass(data) : null;
}

export async function deleteClass(id: string): Promise<void> {
  const { error } = await serviceClient().from("classes").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

function mapClassSubject(r: Row): ClassSubject {
  const subject = r.subjects as Row | null;
  return {
    id: r.id as string,
    classId: r.class_id as string,
    subjectId: r.subject_id as string,
    subjectName: subject?.name as string | undefined,
    department: (subject?.department as ClassSubject["department"]) ?? null,
    teacherId: (r.teacher_id as string | null) ?? null,
    teacherName: ((r.staff as Row | null)?.full_name as string | undefined) ?? null,
  };
}

export async function listClassSubjects(classId: string): Promise<ClassSubject[]> {
  const { data } = await serviceClient()
    .from("class_subjects")
    .select("*, subjects(name, department), staff(full_name)")
    .eq("class_id", classId)
    // Report-sheet order; subjects added before ordering existed go last.
    .order("position", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: true });
  return (data ?? []).map(mapClassSubject);
}

export async function addClassSubject(classId: string, subjectId: string): Promise<void> {
  const { error } = await serviceClient()
    .from("class_subjects")
    .insert({ class_id: classId, subject_id: subjectId });
  if (error && (error as { code?: string }).code !== "23505") {
    throw new Error(error.message);
  }
}

export async function removeClassSubject(classId: string, subjectId: string): Promise<void> {
  const { error } = await serviceClient()
    .from("class_subjects")
    .delete()
    .eq("class_id", classId)
    .eq("subject_id", subjectId);
  if (error) throw new Error(error.message);
}

/** Who teaches one of a class's subjects (null to leave it unassigned). False when the class doesn't take it. */
export async function setClassSubjectTeacher(classId: string, subjectId: string, teacherId: string | null): Promise<boolean> {
  const { data, error } = await serviceClient()
    .from("class_subjects")
    .update({ teacher_id: teacherId })
    .eq("class_id", classId)
    .eq("subject_id", subjectId)
    .select("id");
  if (error) throw new Error(error.message);
  return (data ?? []).length > 0;
}

/**
 * One subject as a class takes it, with its teacher (what deciding who may
 * mark it needs), or null when the class doesn't take that subject.
 */
export async function findClassSubject(classId: string, subjectId: string): Promise<{ teacherId: string | null } | null> {
  const { data, error } = await serviceClient()
    .from("class_subjects")
    .select("teacher_id, staff(active)")
    .eq("class_id", classId)
    .eq("subject_id", subjectId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? { teacherId: activeTeacher(data as Row) } : null;
}

/**
 * A class subject's teacher, if their account is on. A teacher whose
 * account is turned off no longer marks it: until an admin assigns someone
 * else, it counts as unassigned (so the class teacher marks it meanwhile).
 */
function activeTeacher(r: Row): string | null {
  return (r.staff as Row | null)?.active ? ((r.teacher_id as string | null) ?? null) : null;
}

/** Every class that takes a subject, with that subject's teacher there (null when unassigned). */
export async function subjectTeachersByClass(subjectId: string): Promise<Map<string, string | null>> {
  const { data, error } = await serviceClient().from("class_subjects").select("class_id, teacher_id, staff(active)").eq("subject_id", subjectId);
  if (error) throw new Error(error.message);
  return new Map((data ?? []).map((r) => [r.class_id as string, activeTeacher(r as Row)]));
}

/**
 * A class as read with "level, arm, campuses(name)", named as on printed
 * school documents (printedClassLabel): "JSS 2A (Obalende)".
 */
export function printedClassLabelOfRow(cls: Record<string, unknown>): string {
  return printedClassLabel({
    level: cls.level as ClassName,
    arm: (cls.arm as string | null) ?? null,
    campusName: (cls.campuses as Record<string, unknown> | null)?.name as string | undefined,
  });
}
