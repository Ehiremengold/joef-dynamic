import "server-only";
import type { NextRequest } from "next/server";
import { getTakerSession } from "@/lib/auth/session";
import { getStudentById } from "@/lib/data/students";
import { listReleasedReportSheets } from "@/lib/data/reports";
import type { ReportSheet, Student } from "@/lib/types";
import { respondWithDocument, type StudentDocument } from "./studentDocument";

/** What a pupil route says when no pupil is signed in. */
export const PUPIL_SIGN_IN = "Please sign in with your admission number and PIN first, then try again.";

/**
 * For the pupil's own report sheets (routes under /api/my): only the
 * signed-in pupil's, and only terms an admin has released (Sessions &
 * terms), so marks still being entered are never shown. Parents use their
 * child's admission number and PIN.
 */
export function respondWithOwnDocument(
  req: NextRequest,
  make: (student: Student, released: ReportSheet[], query: URLSearchParams) => Promise<StudentDocument>
): Promise<Response> {
  return respondWithDocument(
    req,
    async () => {
      const taker = await getTakerSession();
      if (!taker || taker.kind !== "student") return { unavailable: PUPIL_SIGN_IN, status: 401 };
      const [student, sheets] = await Promise.all([getStudentById(taker.id), listReleasedReportSheets(taker.id)]);
      if (!student) return { unavailable: "Your record wasn't found. Please ask the school.", status: 404 };
      return { student, sheets };
    },
    make
  );
}
