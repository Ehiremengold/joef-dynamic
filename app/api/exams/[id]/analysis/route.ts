import { NextRequest, NextResponse } from "next/server";
import { requireExamAccess } from "@/lib/access";
import { errorResponse } from "@/lib/api";
import { requireStaff } from "@/lib/auth/staff";
import { getExam } from "@/lib/data/exams";
import { analyseExam } from "@/lib/data/review";

type Params = { params: Promise<{ id: string }> };

/** GET /api/exams/:id/analysis — staff: how everyone did, overall and question by question. */
export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const staff = await requireStaff();
    const { id } = await params;
    const exam = await getExam(id);
    // Someone else's test reads as missing (a teacher sees only their own).
    requireExamAccess(staff, exam);
    return NextResponse.json({ analysis: await analyseExam(exam) });
  } catch (e) {
    return errorResponse(e);
  }
}
