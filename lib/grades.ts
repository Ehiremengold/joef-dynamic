import type { ClassName } from "./types";

/**
 * The school's grade keys, best first: a subject percentage at or above `from`
 * earns the grade. Printed under the scores on every report sheet.
 *
 * `pass` decides the Third Term verdict (promoted, or see the principal),
 * `comment` is the principal's comment for an overall percentage in that band,
 * and `tone` colours the grade in the printed key.
 */
export type Grade = { grade: string; from: number; remark: string; pass: boolean; comment: string; tone: "good" | "fair" | "fail" };

export type GradeKey = {
  grades: readonly Grade[];
  /**
   * Written with whole-number ranges ("74 - 70"), so a percentage is rounded
   * to the nearest whole number before it is graded: 74.5 is A1, as the
   * printed key reads. The primary key's ranges share their ends ("80 - 65")
   * and grade the percentage as it is.
   */
  wholeNumbers: boolean;
};

const EXCELLENT = "Excellent result, keep it up!";
const VERY_GOOD = "A very good result. Keep working hard.";
const FAIR = "A fair result; there is room for improvement next term.";
const PASS = "A pass, but more effort is needed next term.";
const WEAK = "A weak result. More effort and support are needed next term.";

/** Nursery and primary. */
export const PRIMARY_GRADE_KEY: GradeKey = {
  wholeNumbers: false,
  grades: [
    { grade: "A", from: 80, remark: "Excellent", pass: true, comment: EXCELLENT, tone: "good" },
    { grade: "B", from: 65, remark: "Very Good", pass: true, comment: VERY_GOOD, tone: "good" },
    { grade: "C", from: 45, remark: "Good", pass: true, comment: FAIR, tone: "fair" },
    { grade: "D", from: 0, remark: "Poor", pass: false, comment: WEAK, tone: "fair" },
  ],
};

/**
 * JSS and SSS, on the WAEC lettering the school asked for (12 Dec 2026). There
 * is no E8, and F9 is 39 and below, so D7 covers 40 to 49.
 */
export const SECONDARY_GRADE_KEY: GradeKey = {
  wholeNumbers: true,
  grades: [
    { grade: "A1", from: 75, remark: "Excellent", pass: true, comment: EXCELLENT, tone: "good" },
    { grade: "B2", from: 70, remark: "Very Good", pass: true, comment: VERY_GOOD, tone: "good" },
    { grade: "B3", from: 65, remark: "Good", pass: true, comment: "A good result. Keep working hard.", tone: "good" },
    ...[60, 55, 50].map((from, i) => ({ grade: `C${4 + i}`, from, remark: "Credit", pass: true, comment: FAIR, tone: "fair" as const })),
    { grade: "D7", from: 40, remark: "Pass", pass: true, comment: PASS, tone: "fair" },
    { grade: "F9", from: 0, remark: "Fail", pass: false, comment: WEAK, tone: "fail" },
  ],
};

const SECONDARY_LEVELS: ReadonlySet<ClassName> = new Set(["JS1", "JS2", "JS3", "SS1", "SS2", "SS3"]);

/** The key for a class level: secondary for JSS and SSS, primary otherwise. */
export function gradeKeyFor(level: ClassName | null | undefined): GradeKey {
  return level && SECONDARY_LEVELS.has(level) ? SECONDARY_GRADE_KEY : PRIMARY_GRADE_KEY;
}

export function gradeFor(percent: number, key: GradeKey): Grade {
  const p = key.wholeNumbers ? Math.round(percent) : percent;
  return key.grades.find((g) => p >= g.from) ?? key.grades[key.grades.length - 1];
}

/** The printed range of each grade: "100 - 75", "74 - 70" … on a whole-number key; "100 - 80", "80 - 65" … otherwise. */
export function gradeRanges(key: GradeKey): { grade: Grade; upper: number }[] {
  return key.grades.map((grade, i) => ({
    grade,
    upper: i === 0 ? 100 : key.grades[i - 1].from - (key.wholeNumbers ? 1 : 0),
  }));
}
