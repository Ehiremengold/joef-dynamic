import "server-only";
import type { NextRequest } from "next/server";
import { AuthError, requireStaff } from "@/lib/auth/staff";
import { getStudentById } from "@/lib/data/students";
import { listReportSheets } from "@/lib/data/reports";
import { mayManageStudent } from "@/lib/access";
import type { ReportSheet, Student } from "@/lib/types";
import { documentUnavailable, pdfResponse } from "./respond";

/** What a student document route makes: a PDF, or why there is none. */
export type StudentDocument = { pdf: Buffer; filename: string } | { unavailable: string };

/** Whose report sheets a route may print, or why it may not (with the status to answer). */
export type DocumentOwner = { student: Student; sheets: ReportSheet[] } | { unavailable: string; status: number };

/**
 * The shared shape of the routes that print a student's report sheets, for
 * staff and for the pupil themselves. `load` decides whose sheets these are
 * (or answers why not). The link opens in a new tab, so anything that goes
 * wrong comes back as a short page saying so, never JSON or a bare error.
 * `?view=1` opens the PDF in the browser to print or save; otherwise it
 * downloads.
 */
export async function respondWithDocument(
  req: NextRequest,
  load: () => Promise<DocumentOwner>,
  make: (student: Student, sheets: ReportSheet[], query: URLSearchParams) => Promise<StudentDocument>
): Promise<Response> {
  try {
    const owner = await load();
    if ("unavailable" in owner) return documentUnavailable(owner.unavailable, owner.status);
    const made = await make(owner.student, owner.sheets, req.nextUrl.searchParams);
    if ("unavailable" in made) return documentUnavailable(made.unavailable);
    return pdfResponse(made.pdf, made.filename, { inline: req.nextUrl.searchParams.get("view") === "1" });
  } catch (e) {
    console.error(e);
    return documentUnavailable("Something went wrong making this document. Please try again in a moment.", 500);
  }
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
      let staff;
      try {
        staff = await requireStaff();
      } catch (e) {
        if (e instanceof AuthError) return { unavailable: "Please sign in to the Staff Section first, then try again.", status: e.status };
        throw e;
      }
      const { id } = await studentId;
      const student = await getStudentById(id);
      if (!student) return { unavailable: "That student wasn't found.", status: 404 };
      if (!(await mayManageStudent(staff, student))) {
        return { unavailable: "Only an admin or this pupil's class teacher can print their report sheets.", status: 403 };
      }
      return { student, sheets: await listReportSheets(id) };
    },
    make
  );
}
