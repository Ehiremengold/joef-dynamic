import type { NextRequest } from "next/server";
import { mayManageClass } from "@/lib/access";
import { getBroadsheet } from "@/lib/data/broadsheet";
import { getClassById } from "@/lib/data/classes";
import { getTermById } from "@/lib/data/terms";
import { buildBroadsheetPdf } from "@/lib/pdf/broadsheet";
import { DocumentUnavailable, respondWithPdf, staffForDocument } from "@/lib/pdf/respond";

/**
 * GET /api/classes/:id/broadsheet?termId=…[&view=1]: the class broadsheet
 * for a term as a landscape PDF, every pupil in every subject (see
 * respondWithPdf for view and errors). An admin or the class teacher, as
 * with report cards.
 */
export function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return respondWithPdf(req, async () => {
    const staff = await staffForDocument();
    const { id } = await params;
    const cls = await getClassById(id);
    if (!cls) throw new DocumentUnavailable("That class wasn't found.");
    if (!mayManageClass(staff, cls)) {
      throw new DocumentUnavailable("Only an admin or this class's class teacher can print its broadsheet.", 403);
    }
    const termId = req.nextUrl.searchParams.get("termId") || "";
    const sheet = termId && (await getTermById(termId)) ? await getBroadsheet(id, termId) : null;
    if (!sheet) throw new DocumentUnavailable("Choose a valid term, then try again.", 400);
    if (sheet.pupilsInClass === 0) {
      throw new DocumentUnavailable(
        `No marks have been entered for ${sheet.classLabel} for ${sheet.termName}, ${sheet.sessionName} yet, so there is no broadsheet. Enter them under Term scores first.`
      );
    }
    return { pdf: await buildBroadsheetPdf(sheet), filename: `Broadsheet - ${sheet.classLabel} - ${sheet.termName} ${sheet.sessionName.replace("/", "-")}.pdf` };
  });
}
