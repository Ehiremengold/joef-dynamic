"use client";

import { classLabel } from "@/lib/classes";
import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ApiError, apiKey, EDITABLE, sendJson, useApi } from "@/lib/client/api";
import { MAX_COMMENT_LENGTH, RATINGS, sameReport, TRAITS, type Rating, type Ratings, type TermReportRow } from "@/lib/reportCard";
import { gradeFor, gradeKeyFor } from "@/lib/grades";
import { isAdmin } from "@/lib/roles";
import { countTermMarks, printedMark } from "@/lib/termMarks";
import type { Class, ReportSheet, SignedInStaff, Term } from "@/lib/types";


/**
 * Where a class teacher rates each student's "Effective Areas" and writes
 * their comment for a term; both print on the student's report sheet.
 * Only the class's own class teacher can edit. Admins can read every class.
 * A term lists the students who were in the class that term.
 */
export default function ReportCardsPanel({ me, onUnauthorized }: { me: SignedInStaff; onUnauthorized: () => void }) {
  const client = useQueryClient();
  const termsQ = useApi<{ terms: Term[] }>("/api/terms", onUnauthorized);
  const classesQ = useApi<{ classes: Class[] }>("/api/classes", onUnauthorized);
  const [chosenTerm, setTermId] = useState("");
  const [chosenClass, setClassId] = useState("");
  const [selected, setSelected] = useState("");
  const [draft, setDraft] = useState<{ ratings: Ratings; teacherComment: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const terms = termsQ.data?.terms ?? [];
  const classes = (classesQ.data?.classes ?? []).filter((c) => isAdmin(me.role) || c.classTeacherId === me.id);
  const termId = chosenTerm || terms.find((t) => t.isCurrent)?.id || terms[terms.length - 1]?.id || "";
  // A teacher who is also an admin starts on their own class.
  const classId = chosenClass || classes.find((c) => c.classTeacherId === me.id)?.id || classes[0]?.id || "";

  const reportsUrl = termId && classId ? `/api/classes/${classId}/reports?termId=${termId}` : null;
  const reportsQ = useApi<{ students: TermReportRow[] }>(reportsUrl, onUnauthorized, EDITABLE);
  const rows = reportsQ.data?.students ?? [];

  useEffect(() => {
    setSelected("");
    setDraft(null);
    setError("");
  }, [reportsUrl]);

  const cls = classes.find((c) => c.id === classId);
  const isClassTeacher = cls?.classTeacherId === me.id;
  const canEdit = isClassTeacher || isAdmin(me.role);
  const student = rows.find((r) => r.studentId === selected);
  const term = terms.find((t) => t.id === termId);
  // The printed sheet shows what's saved, so say when the screen has more.
  const unsaved = !!student && !!draft && !sameReport(draft, student);

  // On a phone the report opens below the whole list: bring it into view.
  const reportBox = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = reportBox.current;
    if (!selected || !box) return;
    const top = box.getBoundingClientRect().top;
    if (top < 0 || top > window.innerHeight * 0.6) box.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [selected]);

  function open(row: TermReportRow) {
    setSelected(row.studentId);
    setDraft({ ratings: { ...row.ratings }, teacherComment: row.teacherComment });
    setNotice("");
    setError("");
  }

  async function save() {
    if (!draft || !student || !reportsUrl) return;
    setSaving(true);
    setError("");
    try {
      const d = await sendJson<{ signedBy: string | null }>(`/api/classes/${classId}/reports`, "PUT", {
        termId,
        studentId: student.studentId,
        ...draft,
      });
      // Show it as saved straight away; the cache holds the class's list.
      client.setQueryData<{ students: TermReportRow[] }>(apiKey(reportsUrl), (old) =>
        old && {
          students: old.students.map((r) =>
            r.studentId === student.studentId
              ? { ...r, ...draft, teacherComment: draft.teacherComment.trim(), signedBy: d.signedBy }
              : r
          ),
        }
      );
      setNotice(`Saved ${student.fullName}'s report.`);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) return onUnauthorized();
      setError(e instanceof Error ? e.message : "Could not save");
    } finally {
      setSaving(false);
    }
  }

  if (termsQ.isPending || classesQ.isPending) return <p className="text-sm text-graphite">Loading…</p>;
  if (classes.length === 0) {
    return (
      <p className="text-sm text-graphite">
        {isAdmin(me.role) ? "No classes yet, add one under the Classes tab." : "You are not assigned as a class teacher for any class yet."}
      </p>
    );
  }

  const selectStyle = "mt-1 cursor-pointer rounded-btn border border-smoke bg-white px-3 py-2 text-sm outline-none focus:border-brand-navy";
  const isComplete = (r: TermReportRow) => Object.keys(r.ratings).length === TRAITS.length && r.teacherComment.trim() !== "";

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold tracking-tight">Report cards</h2>
        <p className="mt-1 text-[13px] text-pewter">
          Rate each student&rsquo;s effective areas and write your comment. Both print on their report sheet for the term;
          the principal&rsquo;s comment is added automatically from their results.
        </p>
      </div>

      <div className="flex flex-wrap gap-3">
        <div>
          <label className="block text-[13px] font-semibold" htmlFor="rc-term">Term</label>
          <select id="rc-term" data-tour="rc-term" value={termId} onChange={(e) => setTermId(e.target.value)} className={selectStyle}>
            {terms.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}, {t.sessionName}
                {t.isCurrent ? " (current)" : ""}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[13px] font-semibold" htmlFor="rc-class">Class</label>
          <select id="rc-class" data-tour="rc-class" value={classId} onChange={(e) => setClassId(e.target.value)} className={selectStyle}>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>{classLabel(c)}</option>
            ))}
          </select>
        </div>
      </div>

      {term && classId && (
        <div className="rounded-btn bg-mist p-3">
          <DocumentLinks
            tour="rc-broadsheet"
            label={`Class broadsheet (${term.name})`}
            path={`/api/classes/${classId}/broadsheet`}
            params={{ termId: term.id }}
          />
          <p className="mt-1 text-[12px] text-pewter">
            Every pupil&rsquo;s marks in every subject for the term, with their average and position, on landscape pages.
          </p>
        </div>
      )}

      {!canEdit && (
        <p className="rounded-card border border-smoke bg-white px-4 py-3 text-[13px] text-graphite">
          Read only. Only this class&rsquo;s class teacher
          {cls?.classTeacherName ? ` (${cls.classTeacherName})` : ""} or an admin can write its reports. You can still
          view or download each student&rsquo;s report sheet.
        </p>
      )}
      {canEdit && !isClassTeacher && (
        <p className="rounded-card border border-smoke bg-white px-4 py-3 text-[13px] text-graphite">
          As an admin you can correct this class&rsquo;s reports. The comment still prints with the class teacher&rsquo;s
          name{cls?.classTeacherName ? ` (${cls.classTeacherName})` : ""}, not yours.
        </p>
      )}
      {(error || reportsQ.error) && (
        <p className="text-sm font-semibold text-brand-red" role="alert">{error || reportsQ.error?.message}</p>
      )}

      {reportsQ.isPending ? (
        <p className="text-sm text-graphite">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-graphite">No active students assigned to this class.</p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
          <ul data-tour="rc-list" className="max-h-[640px] overflow-y-auto rounded-card border border-smoke bg-white p-2">
            {rows.map((r) => (
              <li key={r.studentId}>
                <button
                  type="button"
                  onClick={() => open(r)}
                  className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-btn px-3 py-2 text-left text-sm ${
                    r.studentId === selected ? "bg-brand-navy text-white" : "hover:bg-mist"
                  }`}
                >
                  <span className="font-semibold">{r.fullName}</span>
                  {isComplete(r) && <span className={r.studentId === selected ? "text-white" : "text-brand-green"}>✓</span>}
                </button>
              </li>
            ))}
          </ul>

          {!student || !draft ? (
            <p className="text-sm text-graphite">Pick a student to {canEdit ? "write" : "read"} their report.</p>
          ) : (
            <div ref={reportBox} className="scroll-mt-4 rounded-card border border-smoke bg-white p-6">
              <h3 className="font-display text-lg font-bold tracking-tight">{student.fullName}</h3>
              <p className="text-[13px] text-pewter">{student.admissionNumber}</p>
              {/* At the top, so they're seen as soon as a student is picked: the marks to check first, then the sheets. */}
              {term && <TermResults studentId={student.studentId} term={term} onUnauthorized={onUnauthorized} />}
              {term && (
                <div className="mt-4 space-y-2 rounded-btn bg-mist p-3">
                  <DocumentLinks
                    tour="rc-print"
                    label={`Report sheet (${term.name})`}
                    path={`/api/students/${student.studentId}/report-sheet`}
                    params={{ termId: term.id }}
                  />
                  <DocumentLinks
                    tour="rc-session"
                    label={`Session report (${term.sessionName ?? "this session"})`}
                    path={`/api/students/${student.studentId}/session-report`}
                    params={{ sessionId: term.sessionId }}
                  />
                  {unsaved && (
                    <p className="text-[13px] text-graphite">These show what&rsquo;s saved: press Save report first.</p>
                  )}
                </div>
              )}

              <h4 className="mt-5 text-sm font-semibold">Effective areas</h4>
              <div data-tour="rc-ratings" className="mt-2 grid gap-x-6 gap-y-2 sm:grid-cols-2">
                {TRAITS.map((trait) => (
                  <label key={trait} className="flex items-center justify-between gap-3 text-sm">
                    {trait}
                    <select
                      value={draft.ratings[trait] ?? ""}
                      disabled={!canEdit}
                      onChange={(e) =>
                        setDraft((d) =>
                          d && {
                            ...d,
                            ratings: { ...d.ratings, [trait]: (e.target.value || undefined) as Rating | undefined },
                          }
                        )
                      }
                      className="cursor-pointer rounded-btn border border-smoke bg-white px-2 py-1 text-[13px] outline-none focus:border-brand-navy disabled:cursor-default disabled:bg-mist"
                    >
                      <option value="">Choose…</option>
                      {RATINGS.map((rating) => (
                        <option key={rating} value={rating}>{rating}</option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>

              <label className="mt-5 block text-sm font-semibold" htmlFor="rc-comment">Teacher&rsquo;s comment</label>
              <textarea
                id="rc-comment"
                data-tour="rc-comment"
                rows={4}
                maxLength={MAX_COMMENT_LENGTH}
                value={draft.teacherComment}
                disabled={!canEdit}
                onChange={(e) => setDraft((d) => d && { ...d, teacherComment: e.target.value })}
                className="mt-2 w-full rounded-btn border border-smoke px-3 py-2.5 text-sm outline-none focus:border-brand-navy disabled:bg-mist"
              />
              <p className="text-right text-[12px] text-pewter">
                {draft.teacherComment.length}/{MAX_COMMENT_LENGTH}
              </p>

              {notice && <p className="mt-2 text-sm font-semibold text-brand-green">{notice}</p>}
              {canEdit && (
                // Kept on screen while scrolling, so Save is never out of sight on a phone.
                <div className="sticky bottom-0 -mx-6 -mb-6 mt-3 flex flex-wrap items-center gap-3 rounded-b-card border-t border-smoke bg-white px-6 py-3">
                  <button
                    type="button"
                    data-tour="rc-save"
                    onClick={save}
                    disabled={saving}
                    className="cursor-pointer rounded-btn bg-brand-red px-6 py-2.5 text-sm font-semibold text-white hover:bg-brand-red-dark disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {saving ? "Saving…" : "Save report"}
                  </button>
                  {unsaved && <span className="text-[13px] text-graphite">Not saved yet</span>}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * The marks on the pupil's report sheet for the term, with totals, grades
 * and their overall, to check on screen before the sheet is viewed, printed
 * or sent. A wrong mark is corrected under Term scores; this refreshes when
 * the page is come back to.
 */
function TermResults({ studentId, term, onUnauthorized }: { studentId: string; term: Term; onUnauthorized: () => void }) {
  const resultsQ = useApi<{ sheet: ReportSheet | null }>(
    `/api/students/${studentId}/term-results?termId=${term.id}`,
    onUnauthorized,
    { staleTime: 0 }
  );
  const sheet = resultsQ.data?.sheet;
  // The tour points here whatever there is to show.
  const box = (children: React.ReactNode) => (
    <div data-tour="rc-results" className="mt-4">
      {children}
    </div>
  );
  if (resultsQ.error) return box(<p className="text-[13px] text-brand-red">{resultsQ.error.message}</p>);
  if (resultsQ.isPending) return box(<p className="text-[13px] text-graphite">Getting their marks…</p>);
  if (!sheet) {
    return box(<p className="text-[13px] text-graphite">No marks have been entered for them for the {term.name} yet. Enter them under Term scores.</p>);
  }
  const key = gradeKeyFor(sheet.level);
  const { rows, obtained, obtainable, overall } = countTermMarks(sheet.subjects, sheet);
  return box(
    <>
      <h4 className="text-sm font-semibold">
        {term.name} results{sheet.classLabel ? `, ${sheet.classLabel}` : ""}
        {resultsQ.isFetching && <span className="ml-2 text-[12px] font-normal text-pewter">Checking for changes…</span>}
      </h4>
      <p className="text-[12px] text-pewter">
        Check these before viewing or printing the report sheet below. A wrong mark is corrected under Term scores; come back here to
        see it, and the report sheet shows it too.
      </p>
      <div className="mt-2 overflow-x-auto rounded-btn border border-smoke">
        <table className="w-full text-left text-[13px]">
          <thead>
            <tr className="border-b border-smoke bg-mist text-[12px] uppercase tracking-wide text-pewter">
              <th className="px-3 py-2 font-semibold">Subject</th>
              <th className="px-3 py-2 font-semibold">CA ({sheet.caMax})</th>
              <th className="px-3 py-2 font-semibold">Exam ({sheet.examMax})</th>
              <th className="px-3 py-2 font-semibold">Total</th>
              <th className="px-3 py-2 font-semibold">Grade</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const grade = gradeFor(r.percent, key);
              return (
                <tr key={r.name} className="border-b border-smoke last:border-0">
                  <td className="px-3 py-1.5 font-semibold">{r.name}</td>
                  <td className="px-3 py-1.5 tabular-nums">{printedMark(r.ca)}</td>
                  <td className="px-3 py-1.5 tabular-nums">{printedMark(r.exam)}</td>
                  <td className="px-3 py-1.5 font-semibold tabular-nums">{printedMark(r.total)}</td>
                  <td className={`px-3 py-1.5 font-semibold ${grade.pass ? "" : "text-brand-red"}`}>{grade.grade}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {overall !== null && (
        <p className="mt-2 text-[13px]">
          <span className="font-semibold">Overall:</span> {printedMark(obtained)} of {obtainable} ({overall.toFixed(2)}%), grade{" "}
          {gradeFor(overall, key).grade}. A dash is a part not entered yet; it counts as 0.
        </p>
      )}
    </>
  );
}

/**
 * "Report sheet (First Term): View · Download". View opens the PDF in the
 * browser's own viewer, to read before printing, then print or save it;
 * Download saves it. Both open a new tab, so a "nothing to print yet" page
 * never replaces this one (and anything typed and not saved on it).
 */
function DocumentLinks({ tour, label, path, params }: { tour: string; label: string; path: string; params: Record<string, string> }) {
  const url = (extra: Record<string, string> = {}) => `${path}?${new URLSearchParams({ ...params, ...extra })}`;
  const link =
    "cursor-pointer rounded-btn border border-brand-navy px-3 py-1.5 text-[13px] font-semibold text-brand-navy transition-colors duration-200 hover:bg-brand-navy hover:text-white";
  return (
    <div data-tour={tour} className="flex flex-wrap items-center gap-2">
      <span className="mr-1 text-sm font-semibold">{label}</span>
      <a href={url({ view: "1" })} target="_blank" rel="noopener noreferrer" className={link}>
        View
      </a>
      <a href={url()} target="_blank" rel="noopener noreferrer" className={link}>
        Download
      </a>
    </div>
  );
}
