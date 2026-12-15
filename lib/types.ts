import type { TermReport } from "./reportCard";

// Youngest to oldest. Keep in step with the level checks in
// supabase/migrations/0009_whole_school_records.sql.
export const CLASSES = [
  "KG1", "KG2", "NUR1", "NUR2",
  "BS1", "BS2", "BS3", "BS4", "BS5",
  "JS1", "JS2", "JS3", "SS1", "SS2", "SS3",
] as const;
export type ClassName = (typeof CLASSES)[number];

/** How each level is written out on documents that leave the school. */
export const LEVEL_NAMES: Record<ClassName, string> = {
  KG1: "KG 1", KG2: "KG 2", NUR1: "Nursery 1", NUR2: "Nursery 2",
  BS1: "Basic 1", BS2: "Basic 2", BS3: "Basic 3", BS4: "Basic 4", BS5: "Basic 5",
  JS1: "JSS 1", JS2: "JSS 2", JS3: "JSS 3", SS1: "SSS 1", SS2: "SSS 2", SS3: "SSS 3",
};

export type ExamType = "entrance" | "class";
export type TakerType = "student" | "candidate";
export type StaffRole = "teacher" | "admin" | "super_admin";

export type Question = {
  id: string;
  text: string;
  options: string[];
  correctIndex: number;
  position: number;
};

export type Exam = {
  id: string;
  type: ExamType;
  className: ClassName | null;
  title: string;
  durationMins: number;
  active: boolean;
  opensAt: string | null;
  closesAt: string | null;
  /** Students may see their answers and the correct ones (see 0020). */
  reviewOpen: boolean;
  /** Each pupil gets the questions, and each question's options, in their own order (0024). */
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  createdBy: string | null;
  createdAt: string;
  questions: Question[];
};

/** Exam as sent to test takers — correct answers stripped. */
export type PublicExam = Omit<Exam, "questions"> & {
  questions: Omit<Question, "correctIndex">[];
};

export type Attempt = {
  id: string;
  /** Null once the exam has been deleted — the result itself is kept. */
  examId: string | null;
  examTitle: string;
  examType: ExamType;
  takerType: TakerType;
  studentId: string | null;
  candidateId: string | null;
  takerName: string;
  className: string | null;
  year: string;
  answers: (number | null)[];
  score: number;
  total: number;
  submittedAt: string;
  /**
   * When the sitting started, and how often (and how long in all) the pupil
   * left the test for another app or tab; null on results from before 0024.
   */
  startedAt: string | null;
  leftCount: number | null;
  awaySeconds: number | null;
  /** The questions as they were when it was submitted; null on results from before 0020. */
  questions: AttemptQuestion[] | null;
  /** On a student's own results: whether they may see their answers yet. */
  reviewOpen?: boolean;
};

/** One question as a result keeps it: what was asked, the choices and the right one. */
export type AttemptQuestion = { text: string; options: string[]; correctIndex: number };

/** One student's result in an exam's list: who, and how they did. */
export type ResultRow = Pick<Attempt, "id" | "takerName" | "className" | "score" | "total" | "submittedAt">;

export type ExamAnalysis = {
  sat: number;
  /** Percentages of the total, rounded. */
  average: number | null;
  highest: number | null;
  lowest: number | null;
  results: ResultRow[];
};

/** A result question by question: what was asked, what they chose, what was right. */
export type AnswerReview = {
  attemptId: string;
  examTitle: string;
  takerName: string;
  className: string | null;
  score: number;
  total: number;
  submittedAt: string;
  /** In the order the pupil saw them; `testNumber` is each question's number on the test itself. */
  items: (AttemptQuestion & { chosen: number | null; testNumber: number })[];
  /**
   * "snapshot": the questions as they were when it was submitted. "current":
   * an older result, compared with the exam's questions as they are now,
   * which may have been edited since.
   */
  source: "snapshot" | "current";
};

/** A sitting that has been started but not yet submitted. */
export type AttemptSession = {
  id: string;
  examId: string;
  studentId: string | null;
  candidateId: string | null;
  takerName: string;
  answers: (number | null)[];
  startedAt: string;
  extraSeconds: number;
  lastSeenAt: string;
  /** How often the pupil has left the test (another app or tab), and for how long in all. */
  leftCount: number;
  awaySeconds: number;
};

/** What a taker's browser needs to render (or resume) a test. */
export type SittingState = {
  answers: (number | null)[];
  secondsLeft: number;
};

/** The signed-in staff member, as the staff pages know them. */
export type SignedInStaff = Pick<Staff, "id" | "fullName" | "role" | "email">;

export type Staff = {
  id: string;
  fullName: string;
  email: string;
  role: StaffRole;
  active: boolean;
  createdAt: string;
};

export type Student = {
  id: string;
  admissionNumber: string;
  fullName: string;
  className: ClassName;
  classId: string | null;
  entryYear: string;
  gender: "male" | "female" | null;
  dateOfBirth: string | null;
  address: string | null;
  phone: string | null;
  active: boolean;
  /** On roster rows only: the session a graduate finished, e.g. "2025/2026". */
  graduatedFrom?: string | null;
  createdAt: string;
};

export type Candidate = {
  id: string;
  candidateNumber: string;
  fullName: string;
  parentPhone: string | null;
  createdAt: string;
};

/** Session payload carried in the taker (student/candidate) cookie. */
export type TakerSession =
  | { kind: "student"; id: string; name: string; className: ClassName }
  | { kind: "candidate"; id: string; name: string };

export type Department = "science" | "art" | "commercial";

export type Campus = {
  id: string;
  name: string;
  createdAt: string;
};

export type Class = {
  id: string;
  campusId: string;
  campusName?: string;
  level: ClassName;
  arm: string | null;
  classTeacherId: string | null;
  classTeacherName?: string | null;
  /** Everyone assigned to teach one of the class's subjects. */
  subjectTeacherIds: string[];
  createdAt: string;
};

export type Subject = {
  id: string;
  name: string;
  code: string | null;
  department: Department | null;
  createdAt: string;
};

export type ClassSubject = {
  id: string;
  classId: string;
  subjectId: string;
  subjectName?: string;
  department?: Department | null;
  /** Who teaches it in this class: enters its term scores. Null until an admin assigns one. */
  teacherId: string | null;
  teacherName: string | null;
};

export type StudentSubjectExemption = {
  id: string;
  studentId: string;
  subjectId: string;
};

export type AcademicSession = {
  id: string;
  name: string;
  isCurrent: boolean;
  createdAt: string;
};

/** The terms of a session, in order. */
export const TERMS_IN_ORDER = ["First Term", "Second Term", "Third Term"] as const;

export type Term = {
  id: string;
  sessionId: string;
  sessionName?: string;
  name: (typeof TERMS_IN_ORDER)[number];
  isCurrent: boolean;
  /** Printed on the term's report sheets, e.g. "2026-09-14". */
  nextTermBegins: string | null;
  /** Whether pupils can see this term's report sheet when they sign in. */
  resultsReleased: boolean;
  createdAt: string;
};

export type ClassAttendance = {
  id: string;
  classId: string;
  termId: string;
  totalDays: number;
  updatedBy: string | null;
  updatedAt: string;
};

export type StudentAttendance = {
  id: string;
  studentId: string;
  termId: string;
  daysPresent: number;
  updatedBy: string | null;
  updatedAt: string;
};

export const PROMOTION_OUTCOMES = ["promoted", "repeated", "graduated"] as const;
export type PromotionOutcome = (typeof PROMOTION_OUTCOMES)[number];

/** A student still waiting to be moved into a session. */
export type PromotionCandidate = {
  id: string;
  fullName: string;
  admissionNumber: string;
  entryYear: string;
};

/** A move already made out of a class into a session; it can be undone. */
export type Promotion = {
  id: string;
  studentId: string;
  fullName: string;
  admissionNumber: string;
  outcome: PromotionOutcome;
  /** e.g. "Obalende · JS2A"; null for a graduate. */
  toClassLabel: string | null;
  createdAt: string;
};

/** Every term score is out of these (CA 40 + exam 60), as in the school's records. */
export const CA_MAX = 40;
export const EXAM_MAX = 60;

/** A subject on a class's score sheet, with how many students have marks. */
export type SubjectProgress = {
  subjectId: string;
  name: string;
  /** The subject teacher, if one is assigned. */
  teacherId: string | null;
  teacherName: string | null;
  /** Whether the person asking may change its marks (a class teacher reads every subject of their class). */
  editable: boolean;
  entered: number;
  /** Students in the class who take it (those exempt don't count). */
  taking: number;
};

/** One student's row on a subject score sheet. Null marks are not entered yet. */
export type ScoreRow = {
  studentId: string;
  fullName: string;
  admissionNumber: string;
  ca: number | null;
  exam: number | null;
  /**
   * They don't take this subject (Students tab → Subjects, or "Takes it").
   * Only where they have no mark for it this term: a mark from a term they
   * did take it stays on that term's sheet, and can still be changed.
   */
  exempt: boolean;
  /** In this class now. "Takes it" is only changed for these (it follows the pupil, not the class). */
  inClass: boolean;
};

/** A pupil's mark in one subject for one term, named: what dropping the subject deletes. */
export type SubjectMark = { subjectId: string; subjectName: string; ca: number | null; exam: number | null };

/** "CA 30, exam 45", "CA none, exam 45". */
export const markText = (m: { ca: number | null; exam: number | null }) => `CA ${m.ca ?? "none"}, exam ${m.exam ?? "none"}`;

/** One student's results for one term, as printed on their report sheet. */
/** A term whose report sheet a pupil may see (released), as their results page lists it. */
export type ReleasedReport = Pick<ReportSheet, "termId" | "termName" | "sessionId" | "sessionName">;

export type ReportSheet = {
  termId: string;
  sessionId: string;
  sessionName: string;
  termName: Term["name"];
  /** The class they sat in that term, e.g. "Basic 1 (Ikoyi)". */
  classLabel: string | null;
  /** That class's level, which picks the grade key (secondary or primary). */
  level: ClassName | null;
  studentsInClass: number | null;
  /** Mean of the class's term percentages. */
  classAverage: number | null;
  attendance: { totalDays: number; daysPresent: number } | null;
  nextTermBegins: string | null;
  caMax: number;
  examMax: number;
  /** In the class's report order. A mark never entered is null. */
  subjects: { name: string; ca: number | null; exam: number | null }[];
  /** The class teacher's ratings and comment; empty until they write it. */
  report: TermReport;
};

/**
 * GET /api/exams/:id/sittings: who is sitting a test now, and who has
 * finished. `takerKey` is the same for one pupil's sitting and then their
 * result, so the leaving watcher can follow a pupil who submits.
 */
export type LiveSitting = {
  id: string;
  takerKey: string;
  takerName: string;
  answered: number;
  total: number;
  secondsLeft: number;
  extraMins: number;
  lastSeenAt: string;
  leftCount: number;
  awaySeconds: number;
};
export type FinishedSitting = {
  id: string;
  takerKey: string;
  takerName: string;
  score: number;
  total: number;
  submittedAt: string;
  startedAt: string | null;
  leftCount: number | null;
  awaySeconds: number | null;
};
export type ExamSittings = { inProgress: LiveSitting[]; submitted: FinishedSitting[] };
