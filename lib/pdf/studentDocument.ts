import "server-only";
import type { NextRequest } from "next/server";
import { getStudentById } from "@/lib/data/students";
import { listReportSheets } from "@/lib/data/reports";
import { mayManageStudent, mayManageStudentForTerm } from "@/lib/access";
import type { ReportSheet, Student } from "@/lib/types";
import { DocumentUnavailable, respondWithPdf, staffForDocument } from "./respond";

/** What a student document route makes: a PDF, or why there is none. */
export type StudentDocument = { pdf: Buffer; filename: string } | { unavailable: string };

/** Whose report sheets a route may print, or why it may not (with the status to answer). */
export type DocumentOwner = { student: Student; sheets: ReportSheet[] } | { unavailable: string; status: number };

/**
 * The routes that print a student's report sheets, for staff and for the
 * pupil themselves (see respondWithPdf). `load` decides whose sheets these
 * are, or answers why not.
 */
export function respondWithDocument(
  req: NextRequest,
  load: () => Promise<DocumentOwner>,
  make: (student: Student, sheets: ReportSheet[], query: URLSearchParams) => Promise<StudentDocument>
): Promise<Response> {
  return respondWithPdf(req, async () => {
    const owner = await load();
    if ("unavailable" in owner) throw new DocumentUnavailable(owner.unavailable, owner.status);
    const made = await make(owner.student, owner.sheets, req.nextUrl.searchParams);
    if ("unavailable" in made) throw new DocumentUnavailable(made.unavailable);
    return made;
  });
}

/**
 * For staff routes (/students/:id/report-sheet, /session-report): an admin,
 * or the pupil's class teacher (lib/access), as with the transcript.
 */
export function respondWithStudentDocument(
  req: NextRequest,
  studentId: Promise<{ id: string }>,
  make: (student: Student, sheets: ReportSheet[], query: URLSearchParams) => Promise<StudentDocument>
): Promise<Response> {
  return respondWithDocument(
    req,
    async () => {
      const staff = await staffForDocument();
      const { id } = await studentId;
      const student = await getStudentById(id);
      if (!student) return { unavailable: "That student wasn't found.", status: 404 };
      // A term's sheet may also be printed by the class teacher they had that term.
      const termId = req.nextUrl.searchParams.get("termId");
      if (!(await (termId ? mayManageStudentForTerm(staff, student, termId) : mayManageStudent(staff, student)))) {
        return { unavailable: "Only an admin or this pupil's class teacher can print their report sheets.", status: 403 };
      }
      return { student, sheets: await listReportSheets(id) };
    },
    make
  );
}
