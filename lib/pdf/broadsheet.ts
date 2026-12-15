import "server-only";
import type { Broadsheet, BroadsheetRow } from "@/lib/data/broadsheet";
import { gradeFor, gradeKeyFor, gradeRanges, type GradeKey } from "@/lib/grades";
import { printedMark } from "@/lib/termMarks";
import { BRAND } from "./brand";
import { contentBottom, createDocument, drawFooter, drawLetterhead, type Box } from "./page";

/** A grade as printed: failing grades in red. */
type GradeText = { text: string; color?: string };

const MARGIN = 24;
// A4 landscape.
const BOX: Box = { left: MARGIN, width: 841.89 - 2 * MARGIN };
const PAD = 2.5;
/** Less padding in the narrow mark columns, so 100 and 27.5 fit. */
const MARK_PAD = 1;

// Column widths. Each subject takes four columns: CA, exam, total, grade.
const SN_WIDTH = 18;
const ADMISSION_WIDTH = 52;
const NAME_WIDTH = 118;
/** What a subject's four cells show: CA, exam, total, grade. */
type SubjectShown = { ca: string; exam: string; total: string; grade: GradeText };
const MARK_COLUMNS: { key: keyof SubjectShown; header: string; width: number; bold?: boolean }[] = [
  { key: "ca", header: "CA", width: 16 },
  { key: "exam", header: "Ex", width: 16 },
  { key: "total", header: "Total", width: 18, bold: true },
  { key: "grade", header: "Grd", width: 15 },
];
const SUBJECT_WIDTH = MARK_COLUMNS.reduce((a, c) => a + c.width, 0);
/** What the overall cells show, on the last page across. */
type OverallShown = { total: string; outOf: string; average: string; grade: GradeText; position: string };
const OVERALL_COLUMNS: { key: keyof OverallShown; header: string; width: number; bold?: boolean }[] = [
  { key: "total", header: "Total", width: 30, bold: true },
  { key: "outOf", header: "Out of", width: 30 },
  { key: "average", header: "Avg %", width: 32, bold: true },
  { key: "grade", header: "Grd", width: 26 },
  { key: "position", header: "Pos.", width: 28, bold: true },
];
const OVERALL_WIDTH = OVERALL_COLUMNS.reduce((a, c) => a + c.width, 0);
/** The width left for subjects beside the pupil columns, and how many subjects that holds without and with the overall columns. */
const SUBJECTS_ROOM = BOX.width - SN_WIDTH - ADMISSION_WIDTH - NAME_WIDTH;
const SUBJECTS_PER_PAGE = Math.floor(SUBJECTS_ROOM / SUBJECT_WIDTH);
const SUBJECTS_ON_LAST_PAGE = Math.floor((SUBJECTS_ROOM - OVERALL_WIDTH) / SUBJECT_WIDTH);
/** The most a name column widens into room the subjects leave. */
const NAME_WIDENS_BY = 160;

const SUBJECT_NAME_HEIGHT = 24;
const MARK_HEADER_HEIGHT = 12;
const ROW_HEIGHT = 13;

type Rect = { x: number; y: number; w: number; h: number };
type Subject = Broadsheet["subjects"][number];
type Cell = { text: string; w: number; bold?: boolean; align?: "left" | "center"; color?: string; pad?: number; shrink?: boolean };

const ordinal = (n: number): string => {
  const tens = n % 100;
  const suffix = tens >= 11 && tens <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th";
  return `${n}${suffix}`;
};
const gradeText = (percent: number, key: GradeKey): GradeText => {
  const grade = gradeFor(percent, key);
  return { text: grade.grade, color: grade.pass ? BRAND.ink : BRAND.red };
};
const NO_GRADE: GradeText = { text: "" };

/**
 * The subjects split into groups that each fit across a landscape page, the
 * last leaving room for the overall columns, evened out so no page is left
 * with one or two subjects.
 */
function subjectGroups(subjects: Subject[]): Subject[][] {
  const n = subjects.length;
  if (n <= SUBJECTS_ON_LAST_PAGE) return [subjects];
  const pages = 1 + Math.ceil((n - SUBJECTS_ON_LAST_PAGE) / SUBJECTS_PER_PAGE);
  const last = Math.max(n - SUBJECTS_PER_PAGE * (pages - 1), Math.min(SUBJECTS_ON_LAST_PAGE, Math.ceil(n / pages)));
  const rest = n - last;
  const groups: Subject[][] = [];
  for (let i = 0, start = 0; i < pages - 1; i++) {
    const size = Math.ceil((rest - start) / (pages - 1 - i));
    groups.push(subjects.slice(start, start + size));
    start += size;
  }
  groups.push(subjects.slice(rest));
  return groups;
}

/** Cut `text` to fit `width` at the current font, with an ellipsis if it had to be cut. */
function fit(doc: PDFKit.PDFDocument, text: string, width: number): string {
  if (doc.widthOfString(text) <= width) return text;
  let cut = text;
  while (cut.length > 1 && doc.widthOfString(`${cut}…`) > width) cut = cut.slice(0, -1);
  return `${cut.trimEnd()}…`;
}

function border(doc: PDFKit.PDFDocument, r: Rect): void {
  doc.rect(r.x, r.y, r.w, r.h).lineWidth(0.4).strokeColor(BRAND.smoke).stroke();
}

/** Text in a box, one line, vertically centred. */
function write(doc: PDFKit.PDFDocument, text: string, r: Rect, align: "left" | "center" = "center", pad = PAD): void {
  doc.text(fit(doc, text, r.w - 2 * pad), r.x + pad, r.y + (r.h - doc.currentLineHeight()) / 2 + 0.5, {
    width: r.w - 2 * pad,
    align,
    lineBreak: false,
  });
}

/** A subject's name on at most two centred lines, the second cut short if it must be. */
function writeSubjectName(doc: PDFKit.PDFDocument, text: string, r: Rect): void {
  const width = r.w - 2 * PAD;
  const lines: string[] = [];
  for (const word of text.split(/\s+/)) {
    const lastLine = lines[lines.length - 1];
    if (lastLine !== undefined && doc.widthOfString(`${lastLine} ${word}`) <= width) lines[lines.length - 1] = `${lastLine} ${word}`;
    else lines.push(word);
  }
  const shown = lines.length > 2 ? [lines[0], lines.slice(1).join(" ")] : lines;
  const lineHeight = doc.currentLineHeight();
  let y = r.y + (r.h - shown.length * lineHeight) / 2 + 0.5;
  for (const line of shown) {
    doc.text(fit(doc, line, width), r.x + PAD, y, { width, align: "center", lineBreak: false });
    y += lineHeight;
  }
}

/** One cell per column, each showing its own value (a grade in its colour). */
function cellsFor<T extends Record<string, string | GradeText>>(
  columns: { key: keyof T; width: number; bold?: boolean }[],
  shown: T,
  pad?: number
): Cell[] {
  return columns.map((c) => {
    const value = shown[c.key];
    return typeof value === "string"
      ? { text: value, w: c.width, bold: c.bold, pad }
      : { text: value.text, w: c.width, bold: c.bold, color: value.color, pad };
  });
}

const BLANK_SUBJECT: SubjectShown = { ca: "", exam: "", total: "", grade: NO_GRADE };
const BLANK_OVERALL: OverallShown = { total: "", outOf: "", average: "", grade: NO_GRADE, position: "" };

/** One page-width of the broadsheet: some subjects, and the overall columns if it's the last. */
class Layout {
  readonly nameWidth: number;
  readonly width: number;

  constructor(
    readonly subjects: Subject[],
    readonly withOverall: boolean
  ) {
    const used = SN_WIDTH + ADMISSION_WIDTH + NAME_WIDTH + subjects.length * SUBJECT_WIDTH + (withOverall ? OVERALL_WIDTH : 0);
    // The name column takes some of whatever the subjects leave.
    this.nameWidth = NAME_WIDTH + Math.min(Math.max(0, BOX.width - used), NAME_WIDENS_BY);
    this.width = used + (this.nameWidth - NAME_WIDTH);
  }

  /** The column headings, at `top`. Returns the y below them. */
  drawHeader(doc: PDFKit.PDFDocument, top: number): number {
    const h = SUBJECT_NAME_HEIGHT + MARK_HEADER_HEIGHT;
    doc.rect(BOX.left, top, this.width, h).fill(BRAND.band);
    doc.fillColor(BRAND.ink).font("Helvetica-Bold").fontSize(7.5);
    let x = BOX.left;
    for (const [label, w] of [["S/N", SN_WIDTH], ["Adm. no.", ADMISSION_WIDTH], ["Name", this.nameWidth]] as const) {
      border(doc, { x, y: top, w, h });
      write(doc, label, { x, y: top, w, h }, label === "Name" ? "left" : "center");
      x += w;
    }
    for (const subject of this.subjects) {
      border(doc, { x, y: top, w: SUBJECT_WIDTH, h: SUBJECT_NAME_HEIGHT });
      doc.font("Helvetica-Bold").fontSize(7);
      writeSubjectName(doc, subject.name, { x, y: top, w: SUBJECT_WIDTH, h: SUBJECT_NAME_HEIGHT });
      doc.font("Helvetica").fontSize(6.5);
      for (const c of MARK_COLUMNS) {
        const r = { x, y: top + SUBJECT_NAME_HEIGHT, w: c.width, h: MARK_HEADER_HEIGHT };
        border(doc, r);
        write(doc, c.header, r, "center", MARK_PAD);
        x += c.width;
      }
    }
    if (this.withOverall) {
      doc.font("Helvetica-Bold").fontSize(7.5);
      for (const c of OVERALL_COLUMNS) {
        border(doc, { x, y: top, w: c.width, h });
        write(doc, c.header, { x, y: top, w: c.width, h });
        x += c.width;
      }
    }
    return top + h;
  }

  /** One row of cells at `top`, shaded if asked. */
  drawRow(doc: PDFKit.PDFDocument, top: number, cells: Cell[], shade: boolean): void {
    if (shade) doc.rect(BOX.left, top, this.width, ROW_HEIGHT).fill(BRAND.zebra);
    let x = BOX.left;
    for (const c of cells) {
      const r = { x, y: top, w: c.w, h: ROW_HEIGHT };
      border(doc, r);
      doc.fillColor(c.color ?? BRAND.ink).font(c.bold ? "Helvetica-Bold" : "Helvetica").fontSize(7.5);
      // A long name gets smaller type before it is cut short.
      if (c.shrink && doc.widthOfString(c.text) > c.w - 2 * PAD) doc.fontSize(6.5);
      write(doc, c.text, r, c.align, c.pad);
      x += c.w;
    }
  }

  /** The four cells under each subject, from what each subject shows. */
  subjectCells(show: (s: Subject) => SubjectShown): Cell[] {
    return this.subjects.flatMap((s) => cellsFor(MARK_COLUMNS, show(s), MARK_PAD));
  }

  /** The overall cells, or none on a page without them. */
  overallCells(shown: OverallShown): Cell[] {
    return this.withOverall ? cellsFor(OVERALL_COLUMNS, shown) : [];
  }
}

function pupilCells(layout: Layout, r: BroadsheetRow, index: number, key: GradeKey): Cell[] {
  return [
    { text: String(index + 1), w: SN_WIDTH },
    { text: r.admissionNumber, w: ADMISSION_WIDTH },
    { text: r.fullName, w: layout.nameWidth, align: "left", bold: true, shrink: true },
    // No mark row: blank. A part not entered: a dash.
    ...layout.subjectCells((s) => {
      const m = r.marks[s.id];
      if (!m) return BLANK_SUBJECT;
      return {
        ca: printedMark(m.ca),
        exam: printedMark(m.exam),
        total: printedMark(m.total),
        grade: gradeText(m.percent, key),
      };
    }),
    ...layout.overallCells(
      r.overall === null
        ? BLANK_OVERALL
        : {
            total: printedMark(r.obtained),
            outOf: printedMark(r.obtainable),
            average: r.overall.toFixed(2),
            grade: gradeText(r.overall, key),
            position: r.position === null ? "" : ordinal(r.position),
          }
    ),
  ];
}

/** Each subject's average total, and the class average. */
function averageCells(layout: Layout, sheet: Broadsheet): Cell[] {
  const subjectAverage = (id: string): string => {
    const totals = sheet.rows.flatMap((r) => (r.marks[id] ? [r.marks[id].total] : []));
    return totals.length ? (totals.reduce((a, b) => a + b, 0) / totals.length).toFixed(1) : "";
  };
  return [
    { text: "Class average", w: SN_WIDTH + ADMISSION_WIDTH + layout.nameWidth, align: "left", bold: true },
    ...layout.subjectCells((s) => ({ ...BLANK_SUBJECT, total: subjectAverage(s.id) })),
    ...layout.overallCells({ ...BLANK_OVERALL, average: sheet.classAverage === null ? "" : sheet.classAverage.toFixed(2) }),
  ];
}

/** The notes under the table: the class figures, the grade key, and what blanks and dashes mean. */
function notes(sheet: Broadsheet, key: GradeKey): string[] {
  const listedWithout = sheet.rows.length - sheet.pupilsInClass;
  return [
    `Pupils in class: ${sheet.pupilsInClass}${listedWithout > 0 ? ` (and ${listedWithout} listed with no marks yet)` : ""}.  ` +
      `CA is out of ${sheet.caMax}, Ex (exam) out of ${sheet.examMax}, total out of ${sheet.caMax + sheet.examMax}.  ` +
      `Grades: ${gradeRanges(key).map(({ grade, upper }) => `${grade.grade} ${upper} - ${grade.from}`).join(",  ")}.`,
    "An empty cell: no mark for that subject (not entered yet, or the pupil doesn't take it). A dash: that part of the mark isn't entered and counts as 0. " +
      "Avg % is out of the subjects the pupil has marks in, as on their report sheet; pupils on the same average share a position.",
  ];
}

/** `y` if `height` fits below it on this page; otherwise a new page, and where `onNewPage` says to carry on. */
function roomFor(doc: PDFKit.PDFDocument, y: number, height: number, onNewPage: () => number): number {
  if (y + height <= contentBottom(doc)) return y;
  drawFooter(doc, BOX);
  doc.addPage();
  return onNewPage();
}

/** One page-width of subjects for every pupil, carrying on down as many pages as it takes. */
function drawGroup(doc: PDFKit.PDFDocument, sheet: Broadsheet, layout: Layout, heading: string, title: string, key: GradeKey): void {
  const continued = () => {
    doc.fillColor(BRAND.graphite).font("Helvetica").fontSize(8.5).text(`Class broadsheet · ${title} (continued)`, BOX.left, MARGIN, { lineBreak: false });
    return layout.drawHeader(doc, MARGIN + 14);
  };
  let y = layout.drawHeader(doc, drawLetterhead(doc, BOX, "CLASS BROADSHEET", heading));
  sheet.rows.forEach((r, i) => {
    y = roomFor(doc, y, ROW_HEIGHT, continued);
    layout.drawRow(doc, y, pupilCells(layout, r, i, key), i % 2 === 1);
    y += ROW_HEIGHT;
  });
  y = roomFor(doc, y, ROW_HEIGHT, continued);
  layout.drawRow(doc, y, averageCells(layout, sheet), true);
  y += ROW_HEIGHT + 8;

  const lines = notes(sheet, key);
  doc.font("Helvetica").fontSize(7.5);
  y = roomFor(doc, y, lines.reduce((h, t) => h + doc.heightOfString(t, { width: BOX.width }) + 2, 0), () => MARGIN);
  // A new page's footer changed the type: set it here, once.
  doc.font("Helvetica").fontSize(7.5).fillColor(BRAND.graphite);
  for (const t of lines) {
    doc.text(t, BOX.left, y, { width: BOX.width });
    y = doc.y + 2;
  }
  drawFooter(doc, BOX);
}

/**
 * The class broadsheet: every pupil's CA, exam, total and grade in every
 * subject for the term, then their overall total, average, grade and
 * position. Landscape A4; a class with more subjects than fit across a page
 * continues on further pages, names repeated, the overall columns on the last.
 */
export async function buildBroadsheetPdf(sheet: Broadsheet): Promise<Buffer> {
  const { doc, done } = createDocument(MARGIN, "landscape");
  const key = gradeKeyFor(sheet.level);
  const title = `${sheet.classLabel} · ${sheet.termName}, ${sheet.sessionName}`;
  const groups = subjectGroups(sheet.subjects);
  groups.forEach((group, g) => {
    if (g > 0) doc.addPage();
    const across = groups.length > 1 ? `  ·  Page ${g + 1} of ${groups.length} across` : "";
    drawGroup(doc, sheet, new Layout(group, g === groups.length - 1), `${title}${across}`, title, key);
  });
  doc.end();
  return done;
}
