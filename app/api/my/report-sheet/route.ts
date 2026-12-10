import type { NextRequest } from "next/server";
import { buildReportSheetPdf } from "@/lib/pdf/documents";
import { respondWithOwnDocument } from "@/lib/pdf/pupilDocument";

/** GET /api/my/report-sheet?termId=…[&view=1] — the signed-in pupil's report sheet for a released term. */
export function GET(req: NextRequest) {
  return respondWithOwnDocument(req, async (student, released, query) => {
    const sheet = released.find((s) => s.termId === query.get("termId"));
    if (!sheet) return { unavailable: "That term's results haven't been released yet. Please check again later." };
    return {
      pdf: await buildReportSheetPdf(student, sheet),
      filename: `Report sheet - ${student.fullName} - ${sheet.termName} ${sheet.sessionName}.pdf`,
    };
  });
}
