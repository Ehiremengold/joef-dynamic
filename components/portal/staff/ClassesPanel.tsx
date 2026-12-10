"use client";

import { useCallback, useState } from "react";
import { ApiError, getJson, sendJson, useApi, useInvalidate } from "@/lib/client/api";
import { subjectHasMarksMessage, type SubjectUsage } from "@/lib/subjectRemoval";
import { CLASSES, type Campus, type Class, type ClassSubject, type Staff, type Subject } from "@/lib/types";
import { useConfirm } from "./useConfirm";

const DEPARTMENTS = [
  { value: "", label: "Core / general" },
  { value: "science", label: "Science" },
  { value: "art", label: "Art" },
  { value: "commercial", label: "Commercial" },
];

export default function ClassesPanel({ onUnauthorized }: { onUnauthorized: () => void }) {
  const invalidate = useInvalidate();
  const campusesQ = useApi<{ campuses: Campus[] }>("/api/campuses", onUnauthorized);
  const classesQ = useApi<{ classes: Class[] }>("/api/classes", onUnauthorized);
  const subjectsQ = useApi<{ subjects: Subject[] }>("/api/subjects", onUnauthorized);
  const staffQ = useApi<{ staff: Staff[] }>("/api/staff", onUnauthorized);
  const [error, setError] = useState("");

  // Every list on this tab can change what another shows (a removed campus
  // takes its classes, a removed subject comes off every class's subject
  // list), so a change refreshes them all, including each class's own lists.
  const load = useCallback(() => {
    invalidate("/api/campuses", "/api/classes", "/api/classes/*", "/api/subjects");
  }, [invalidate]);

  if ([campusesQ, classesQ, subjectsQ, staffQ].some((q) => q.isPending)) {
    return <p className="text-sm text-graphite">Loading…</p>;
  }
  const campuses = campusesQ.data?.campuses ?? [];
  const classes = classesQ.data?.classes ?? [];
  const subjects = subjectsQ.data?.subjects ?? [];
  const staff = staffQ.data?.staff ?? [];

  return (
    <div className="space-y-10">
      {error && (
        <p className="text-sm font-semibold text-brand-red" role="alert">{error}</p>
      )}
      <CampusesSection campuses={campuses} onChanged={load} onUnauthorized={onUnauthorized} setError={setError} />
      <SubjectsSection subjects={subjects} onChanged={load} onUnauthorized={onUnauthorized} setError={setError} />
      <ClassesSection
        campuses={campuses}
        classes={classes}
        subjects={subjects}
        staff={staff}
        onChanged={load}
        onUnauthorized={onUnauthorized}
        setError={setError}
      />
    </div>
  );
}

function CampusesSection({
  campuses,
  onChanged,
  onUnauthorized,
  setError,
}: {
  campuses: Campus[];
  onChanged: () => void;
  onUnauthorized: () => void;
  setError: (s: string) => void;
}) {
  const { confirm, dialog } = useConfirm();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/campuses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      if (res.status === 401 || res.status === 403) return onUnauthorized();
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Could not add campus");
      setName("");
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not add campus");
    } finally {
      setBusy(false);
    }
  }

  async function remove(c: Campus) {
    const ok = await confirm({
      title: `Remove the ${c.name} campus?`,
      message: "Its classes are removed with it.",
      confirmLabel: "Remove campus",
      danger: true,
    });
    if (!ok) return;
    const res = await fetch(`/api/campuses/${c.id}`, { method: "DELETE" });
    if (res.status === 401 || res.status === 403) return onUnauthorized();
    if (res.ok) onChanged();
  }

  return (
    <section data-tour="classes-campuses">
      {dialog}
      <h2 className="font-display text-xl font-bold tracking-tight">Campuses</h2>
      <div className="mt-3 flex flex-wrap gap-2">
        {campuses.map((c) => (
          <span
            key={c.id}
            className="flex items-center gap-2 rounded-btn border border-smoke bg-white px-3 py-1.5 text-sm"
          >
            {c.name}
            <button
              type="button"
              onClick={() => remove(c)}
              className="cursor-pointer text-pewter hover:text-brand-red"
              aria-label={`Remove ${c.name}`}
            >
              ×
            </button>
          </span>
        ))}
        {campuses.length === 0 && <p className="text-sm text-graphite">No campuses yet.</p>}
      </div>
      <form onSubmit={add} className="mt-3 flex max-w-sm gap-2">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Ikoyi"
          className="flex-1 rounded-btn border border-smoke px-3 py-2 text-sm outline-none focus:border-brand-navy"
        />
        <button
          type="submit"
          disabled={busy || name.trim().length < 2}
          className="cursor-pointer rounded-btn bg-brand-red px-4 py-2 text-sm font-semibold text-white hover:bg-brand-red-dark disabled:cursor-not-allowed disabled:opacity-50"
        >
          Add
        </button>
      </form>
    </section>
  );
}

function SubjectsSection({
  subjects,
  onChanged,
  onUnauthorized,
  setError,
}: {
  subjects: Subject[];
  onChanged: () => void;
  onUnauthorized: () => void;
  setError: (s: string) => void;
}) {
  const { confirm, dialog } = useConfirm();
  const [name, setName] = useState("");
  const [department, setDepartment] = useState("");
  const [busy, setBusy] = useState(false);
  // Shown beside the catalog rather than at the top of the tab, where it would be off screen.
  const [problem, setProblem] = useState("");
  const [removing, setRemoving] = useState(false);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setProblem("");
    try {
      const res = await fetch("/api/subjects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, department: department || null }),
      });
      if (res.status === 401 || res.status === 403) return onUnauthorized();
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Could not add subject");
      setName("");
      setDepartment("");
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not add subject");
    } finally {
      setBusy(false);
    }
  }

  async function remove(s: Subject) {
    // One at a time: a second press while the check or the dialog is open does nothing.
    if (removing) return;
    setRemoving(true);
    setError("");
    setProblem("");
    const denied = (e: unknown) => e instanceof ApiError && (e.status === 401 || e.status === 403);
    // Someone else removed it since the list loaded: show the list as it is now.
    const gone = (e: unknown) => {
      if (!(e instanceof ApiError && e.status === 404)) return false;
      onChanged();
      setProblem(`${s.name} has already been removed.`);
      return true;
    };
    try {
      // Which classes lose it, so the admin sees exactly what they're removing.
      // If that can't be read, the confirmation falls back to the general warning.
      let usage: SubjectUsage | null = null;
      try {
        usage = await getJson<SubjectUsage>(`/api/subjects/${s.id}/usage`);
      } catch (e) {
        if (denied(e)) return onUnauthorized();
        if (gone(e)) return;
      }
      if (usage?.hasMarks) {
        setProblem(subjectHasMarksMessage(s.name));
        return;
      }
      const ok = await confirm({
        title: `Remove ${s.name}?`,
        message: usage ? <RemovalSummary usage={usage} /> : "It comes off the subject catalog and every class that offers it.",
        confirmLabel: "Remove subject",
        danger: true,
      });
      if (!ok) return;
      try {
        await sendJson(`/api/subjects/${s.id}`, "DELETE");
        onChanged();
      } catch (e) {
        if (denied(e)) return onUnauthorized();
        if (gone(e)) return;
        setProblem(e instanceof Error ? e.message : `Could not remove ${s.name}`);
      }
    } finally {
      setRemoving(false);
    }
  }

  return (
    <section data-tour="classes-subjects">
      {dialog}
      <h2 className="font-display text-xl font-bold tracking-tight">Subject catalog</h2>
      <p className="mt-1 text-[13px] text-pewter">
        Senior secondary science, art and commercial subjects all live here. Tag each with its
        department, then add the ones a class offers below.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {subjects.map((s) => (
          <span
            key={s.id}
            className="flex items-center gap-2 rounded-btn border border-smoke bg-white px-3 py-1.5 text-sm"
          >
            {s.name}
            {s.department && <span className="text-[11px] uppercase text-pewter">{s.department}</span>}
            <button
              type="button"
              onClick={() => remove(s)}
              disabled={removing}
              className="cursor-pointer text-pewter hover:text-brand-red disabled:cursor-wait disabled:opacity-50"
              aria-label={`Remove ${s.name}`}
            >
              ×
            </button>
          </span>
        ))}
        {subjects.length === 0 && <p className="text-sm text-graphite">No subjects yet.</p>}
      </div>
      {problem && (
        <p className="mt-3 max-w-[640px] text-sm font-semibold text-brand-red" role="alert">
          {problem}{" "}
          <button
            type="button"
            onClick={() => setProblem("")}
            className="cursor-pointer font-semibold text-graphite underline hover:text-ink"
          >
            Dismiss
          </button>
        </p>
      )}
      <form onSubmit={add} className="mt-3 flex max-w-lg flex-wrap gap-2">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Biology"
          className="flex-1 rounded-btn border border-smoke px-3 py-2 text-sm outline-none focus:border-brand-navy"
        />
        <select
          value={department}
          onChange={(e) => setDepartment(e.target.value)}
          className="cursor-pointer rounded-btn border border-smoke bg-white px-3 py-2 text-sm outline-none focus:border-brand-navy"
        >
          {DEPARTMENTS.map((d) => (
            <option key={d.value} value={d.value}>{d.label}</option>
          ))}
        </select>
        <button
          type="submit"
          disabled={busy || name.trim().length < 2}
          className="cursor-pointer rounded-btn bg-brand-red px-4 py-2 text-sm font-semibold text-white hover:bg-brand-red-dark disabled:cursor-not-allowed disabled:opacity-50"
        >
          Add
        </button>
      </form>
    </section>
  );
}

/** The body of "Remove <subject>?": the classes that lose it, and any pupils' notes that go with it. */
function RemovalSummary({ usage }: { usage: SubjectUsage }) {
  const n = usage.classes.length;
  const pupils = usage.exemptions;
  return (
    <>
      <p>
        {n === 0
          ? "No class offers it yet. It comes off the subject catalog."
          : `It comes off the subject catalog and the ${n === 1 ? "class that offers" : `${n} classes that offer`} it:`}
      </p>
      {n > 0 && (
        <ul className="mt-2 flex max-h-48 flex-wrap gap-1.5 overflow-y-auto">
          {usage.classes.map((c) => (
            <li key={c} className="whitespace-nowrap rounded-btn bg-mist px-2 py-0.5 text-[13px] font-semibold text-ink">
              {c}
            </li>
          ))}
        </ul>
      )}
      {pupils > 0 && (
        <p className="mt-2">
          {pupils === 1 ? "1 pupil is" : `${pupils} pupils are`} marked as not taking it. That note is removed too.
        </p>
      )}
    </>
  );
}

function ClassesSection({
  campuses,
  classes,
  subjects,
  staff,
  onChanged,
  onUnauthorized,
  setError,
}: {
  campuses: Campus[];
  classes: Class[];
  subjects: Subject[];
  staff: Staff[];
  onChanged: () => void;
  onUnauthorized: () => void;
  setError: (s: string) => void;
}) {
  const { confirm, dialog } = useConfirm();
  const [campusId, setCampusId] = useState("");
  const [level, setLevel] = useState<string>(CLASSES[0]);
  const [arm, setArm] = useState("");
  const [busy, setBusy] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/classes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ campusId, level, arm: arm || null }),
      });
      if (res.status === 401 || res.status === 403) return onUnauthorized();
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Could not add class");
      setArm("");
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not add class");
    } finally {
      setBusy(false);
    }
  }

  async function remove(c: Class) {
    const ok = await confirm({
      title: `Remove ${c.level}${c.arm ?? ""}?`,
      message: "Students keep their old class name but lose this assignment.",
      confirmLabel: "Remove class",
      danger: true,
    });
    if (!ok) return;
    const res = await fetch(`/api/classes/${c.id}`, { method: "DELETE" });
    if (res.status === 401 || res.status === 403) return onUnauthorized();
    if (res.ok) onChanged();
  }

  async function setTeacher(c: Class, classTeacherId: string) {
    const res = await fetch(`/api/classes/${c.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ classTeacherId: classTeacherId || null }),
    });
    if (res.status === 401 || res.status === 403) return onUnauthorized();
    if (res.ok) onChanged();
  }

  return (
    <section>
      {dialog}
      <h2 className="font-display text-xl font-bold tracking-tight">Classes &amp; arms</h2>
      <p className="mt-1 text-[13px] text-pewter">
        Add arms freely per campus: Ikoyi can run several arms per level, Obalende can run one.
        Assign each class a class teacher and the subjects it offers.
      </p>

      <form data-tour="classes-add" onSubmit={add} className="mt-3 flex flex-wrap items-end gap-2">
        <div>
          <label className="block text-[13px] font-semibold" htmlFor="cls-campus">Campus</label>
          <select
            id="cls-campus"
            value={campusId}
            onChange={(e) => setCampusId(e.target.value)}
            className="mt-1 cursor-pointer rounded-btn border border-smoke bg-white px-3 py-2 text-sm outline-none focus:border-brand-navy"
          >
            <option value="">Choose campus</option>
            {campuses.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[13px] font-semibold" htmlFor="cls-level">Level</label>
          <select
            id="cls-level"
            value={level}
            onChange={(e) => setLevel(e.target.value)}
            className="mt-1 cursor-pointer rounded-btn border border-smoke bg-white px-3 py-2 text-sm outline-none focus:border-brand-navy"
          >
            {CLASSES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[13px] font-semibold" htmlFor="cls-arm">Arm (optional)</label>
          <input
            id="cls-arm"
            type="text"
            value={arm}
            onChange={(e) => setArm(e.target.value)}
            placeholder="e.g. A"
            className="mt-1 w-24 rounded-btn border border-smoke px-3 py-2 text-sm outline-none focus:border-brand-navy"
          />
        </div>
        <button
          type="submit"
          disabled={busy || !campusId}
          className="cursor-pointer rounded-btn bg-brand-red px-4 py-2 text-sm font-semibold text-white hover:bg-brand-red-dark disabled:cursor-not-allowed disabled:opacity-50"
        >
          Add class
        </button>
      </form>

      <div className="mt-4 space-y-3">
        {classes.length === 0 && <p className="text-sm text-graphite">No classes yet.</p>}
        {classes.map((c) => (
          <div key={c.id} className="rounded-card border border-smoke bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-semibold">
                  {c.level}
                  {c.arm ? ` ${c.arm}` : ""} <span className="font-normal text-pewter">· {c.campusName}</span>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <label className="text-[13px] text-pewter" htmlFor={`teacher-${c.id}`}>Class teacher</label>
                <select
                  id={`teacher-${c.id}`}
                  data-tour="class-teacher"
                  value={c.classTeacherId ?? ""}
                  onChange={(e) => setTeacher(c, e.target.value)}
                  className="cursor-pointer rounded-btn border border-smoke bg-white px-2 py-1.5 text-[13px] outline-none focus:border-brand-navy"
                >
                  <option value="">Unassigned</option>
                  {staff.map((s) => (
                    <option key={s.id} value={s.id}>{s.fullName}</option>
                  ))}
                </select>
                <button
                  type="button"
                  data-tour="class-subjects"
                  onClick={() => setExpanded(expanded === c.id ? null : c.id)}
                  className="cursor-pointer text-[13px] font-semibold text-brand-navy hover:underline"
                >
                  {expanded === c.id ? "Hide subjects" : "Subjects"}
                </button>
                <button
                  type="button"
                  data-tour="class-remove"
                  onClick={() => remove(c)}
                  className="cursor-pointer text-[13px] font-semibold text-brand-red hover:underline"
                >
                  Remove
                </button>
              </div>
            </div>
            {expanded === c.id && (
              <ClassSubjectsEditor
                classId={c.id}
                subjects={subjects}
                staff={staff}
                onUnauthorized={onUnauthorized}
              />
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

/**
 * A class's subjects, each with its subject teacher: the one who enters its
 * term scores for this class. Unassigned, the class teacher enters them.
 */
function ClassSubjectsEditor({
  classId,
  subjects,
  staff,
  onUnauthorized,
}: {
  classId: string;
  subjects: Subject[];
  staff: Staff[];
  onUnauthorized: () => void;
}) {
  const invalidate = useInvalidate();
  const assignedQ = useApi<{ subjects: ClassSubject[] }>(`/api/classes/${classId}/subjects`, onUnauthorized);
  const assigned = assignedQ.data?.subjects ?? [];
  const loading = assignedQ.isPending;
  const [adding, setAdding] = useState(false);

  const load = useCallback(() => invalidate(`/api/classes/${classId}/subjects`), [invalidate, classId]);

  const assignedIds = new Set(assigned.map((a) => a.subjectId));
  const available = subjects.filter((s) => !assignedIds.has(s.id));

  async function addSubject(subjectId: string) {
    if (!subjectId) return;
    setAdding(true);
    try {
      const res = await fetch(`/api/classes/${classId}/subjects`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subjectId }),
      });
      if (res.status === 401 || res.status === 403) return onUnauthorized();
      if (res.ok) await load();
    } finally {
      setAdding(false);
    }
  }

  const [teacherError, setTeacherError] = useState("");
  async function setTeacher(subjectId: string, teacherId: string) {
    setTeacherError("");
    try {
      await sendJson(`/api/classes/${classId}/subjects`, "PATCH", { subjectId, teacherId: teacherId || null });
      // The class list knows who teaches in each class (Term scores uses it).
      await invalidate(`/api/classes/${classId}/subjects`, "/api/classes");
    } catch (e) {
      if (e instanceof ApiError && (e.status === 401 || e.status === 403)) return onUnauthorized();
      setTeacherError(e instanceof Error ? e.message : "Could not change the teacher");
    }
  }

  async function removeSubject(subjectId: string) {
    const res = await fetch(`/api/classes/${classId}/subjects`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subjectId }),
    });
    if (res.status === 401 || res.status === 403) return onUnauthorized();
    if (res.ok) await load();
  }

  return (
    <div className="mt-4 border-t border-smoke pt-4">
      {loading ? (
        <p className="text-sm text-graphite">Loading…</p>
      ) : (
        <>
          {assigned.length === 0 ? (
            <p className="text-sm text-graphite">No subjects assigned yet.</p>
          ) : (
            <>
              <p className="mb-2 text-[13px] text-pewter">
                Each subject&rsquo;s teacher enters its term scores for this class. Until one is chosen, the class teacher does.
              </p>
              <ul className="divide-y divide-smoke rounded-btn border border-smoke">
                {assigned.map((a) => (
                  <li key={a.subjectId} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-[13px]">
                    <span className="font-semibold">{a.subjectName}</span>
                    <span className="flex items-center gap-3">
                      <select
                        data-tour="class-subject-teacher"
                        value={a.teacherId ?? ""}
                        onChange={(e) => setTeacher(a.subjectId, e.target.value)}
                        aria-label={`Subject teacher for ${a.subjectName}`}
                        className="cursor-pointer rounded-btn border border-smoke bg-white px-2 py-1 text-[13px] outline-none focus:border-brand-navy"
                      >
                        <option value="">No subject teacher yet</option>
                        {staff
                          .filter((s) => s.active || s.id === a.teacherId)
                          .map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.fullName}
                              {s.active ? "" : " (account off: class teacher marks it)"}
                            </option>
                          ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => removeSubject(a.subjectId)}
                        className="cursor-pointer text-pewter hover:text-brand-red"
                        aria-label={`Remove ${a.subjectName}`}
                      >
                        ×
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
          {teacherError && <p className="mt-2 text-sm font-semibold text-brand-red" role="alert">{teacherError}</p>}
          {available.length > 0 && (
            <select
              value=""
              disabled={adding}
              onChange={(e) => addSubject(e.target.value)}
              className="mt-3 cursor-pointer rounded-btn border border-smoke bg-white px-3 py-2 text-sm outline-none focus:border-brand-navy disabled:opacity-50"
            >
              <option value="">Add a subject…</option>
              {available.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          )}
        </>
      )}
    </div>
  );
}
