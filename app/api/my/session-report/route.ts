import type { NextRequest } from "next/server";
import { buildSessionReportPdf } from "@/lib/pdf/documents";
import { respondWithOwnDocument } from "@/lib/pdf/pupilDocument";

/**
 * GET /api/my/session-report?sessionId=…[&view=1] — the signed-in pupil's
 * session report, from that session's released terms only.
 */
export function GET(req: NextRequest) {
  return respondWithOwnDocument(req, async (student, released, query) => {
    const session = released.filter((s) => s.sessionId === query.get("sessionId"));
    if (session.length === 0) return { unavailable: "No results have been released for that session yet. Please check again later." };
    return {
      pdf: await buildSessionReportPdf(student, session),
      filename: `Session report - ${student.fullName} - ${session[0].sessionName}.pdf`,
    };
  });
}
