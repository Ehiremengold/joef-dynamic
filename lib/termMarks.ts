/**
 * How a term's marks are counted and ordered on the printed documents (the
 * report sheet, the session report, the class broadsheet), so they agree.
 */

/** Report-sheet order: by the subject's place in the class's order, then A to Z. A subject with no place (Infinity) goes last. */
export const inReportOrder = (a: { position: number; name: string }, b: { position: number; name: string }): number =>
  a.position - b.position || a.name.localeCompare(b.name);

/** A mark part as read from the database: a number, or null when not entered. */
export const markOrNull = (v: unknown): number | null => (v === null || v === undefined ? null : Number(v));

/** A mark as printed and shown: without trailing zeros (30, 27.5), or "-" when not entered. */
export const printedMark = (v: number | null): string => (v === null ? "-" : String(Math.round(v * 100) / 100));

/** What CA and exam are out of; a subject's total is out of both together. */
export type MarkMaxima = { caMax: number; examMax: number };

/**
 * A pupil's marks for a term as their report sheet counts them: every subject
 * they have a mark row for, each out of CA + exam, a part not entered
 * counting as 0. `overall` is the percentage of everything they could have
 * scored, or null with no subjects at all.
 */
export function countTermMarks<T extends { ca: number | null; exam: number | null }>(
  subjects: T[],
  maxima: MarkMaxima
): { rows: (T & { total: number; percent: number })[]; obtained: number; obtainable: number; overall: number | null } {
  const outOf = maxima.caMax + maxima.examMax;
  const rows = subjects.map((s) => {
    const total = (s.ca ?? 0) + (s.exam ?? 0);
    return { ...s, total, percent: outOf ? (total / outOf) * 100 : 0 };
  });
  const obtained = rows.reduce((sum, r) => sum + r.total, 0);
  const obtainable = rows.length * outOf;
  return { rows, obtained, obtainable, overall: obtainable ? (obtained / obtainable) * 100 : null };
}
