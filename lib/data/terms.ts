import "server-only";
import { serviceClient } from "@/lib/supabase/server";
import type { AcademicSession, Term } from "@/lib/types";

type Row = Record<string, unknown>;

function mapSession(r: Row): AcademicSession {
  return {
    id: r.id as string,
    name: r.name as string,
    isCurrent: r.is_current as boolean,
    createdAt: r.created_at as string,
  };
}

function mapTerm(r: Row): Term {
  const session = r.academic_sessions as Row | null;
  return {
    id: r.id as string,
    sessionId: r.session_id as string,
    sessionName: session?.name as string | undefined,
    name: r.name as Term["name"],
    isCurrent: r.is_current as boolean,
    nextTermBegins: (r.next_term_begins as string | null) ?? null,
    resultsReleased: (r.results_released as boolean | null) ?? false,
    createdAt: r.created_at as string,
  };
}

/**
 * Every session, newest first. The current session is the current term's
 * session whenever a term is current, so the two can never disagree, even
 * if the stored flag was left behind (a term made current before they were
 * kept in step).
 */
export async function listSessions(): Promise<AcademicSession[]> {
  const supa = serviceClient();
  const [{ data }, { data: term }] = await Promise.all([
    supa.from("academic_sessions").select("*").order("name", { ascending: false }),
    supa.from("terms").select("session_id").eq("is_current", true).maybeSingle(),
  ]);
  const sessions = (data ?? []).map(mapSession);
  const currentId = term?.session_id as string | undefined;
  return currentId ? sessions.map((s) => ({ ...s, isCurrent: s.id === currentId })) : sessions;
}

/** One session by id (its stored flags, not the derived current session). */
export async function getSessionById(id: string): Promise<AcademicSession | null> {
  const { data } = await serviceClient().from("academic_sessions").select("*").eq("id", id).maybeSingle();
  return data ? mapSession(data) : null;
}

export async function createSession(name: string): Promise<AcademicSession> {
  const { data, error } = await serviceClient()
    .from("academic_sessions")
    .insert({ name })
    .select("*")
    .single();
  if (error) {
    if ((error as { code?: string }).code === "23505") {
      throw new Error("That academic session already exists");
    }
    throw new Error(error.message);
  }
  return mapSession(data);
}

/** Make `id` the current session, unsetting any prior current session first. */
export async function setCurrentSession(id: string): Promise<void> {
  const supa = serviceClient();
  const { error: unsetErr } = await supa
    .from("academic_sessions")
    .update({ is_current: false })
    .eq("is_current", true);
  if (unsetErr) throw new Error(unsetErr.message);
  const { error } = await supa.from("academic_sessions").update({ is_current: true }).eq("id", id);
  if (error) throw new Error(error.message);
}

const TERM_SELECT = "*, academic_sessions(name)";

export async function listTerms(filter?: { sessionId?: string }): Promise<Term[]> {
  let q = serviceClient().from("terms").select(TERM_SELECT).order("created_at", { ascending: true });
  if (filter?.sessionId) q = q.eq("session_id", filter.sessionId);
  const { data } = await q;
  return (data ?? []).map(mapTerm);
}

export async function createTerm(input: {
  sessionId: string;
  name: Term["name"];
}): Promise<Term> {
  const { data, error } = await serviceClient()
    .from("terms")
    .insert({ session_id: input.sessionId, name: input.name })
    .select(TERM_SELECT)
    .single();
  if (error) {
    if ((error as { code?: string }).code === "23505") {
      throw new Error("That term already exists for the session");
    }
    throw new Error(error.message);
  }
  return mapTerm(data);
}

/**
 * Make `id` the current term, unsetting any prior current term first. Its
 * session becomes the current session too, so the two never disagree.
 */
export async function setCurrentTerm(id: string): Promise<void> {
  const supa = serviceClient();
  const term = await getTermById(id);
  if (!term) throw new Error("Term not found");
  const { error: unsetErr } = await supa.from("terms").update({ is_current: false }).eq("is_current", true);
  if (unsetErr) throw new Error(unsetErr.message);
  const { error } = await supa.from("terms").update({ is_current: true }).eq("id", id);
  if (error) throw new Error(error.message);
  await setCurrentSession(term.sessionId);
}

/** The date printed as "Next term begins" on the term's report sheets; null clears it. */
export async function setNextTermBegins(id: string, date: string | null): Promise<void> {
  const { error } = await serviceClient().from("terms").update({ next_term_begins: date }).eq("id", id);
  if (error) throw new Error(error.message);
}

/** Let pupils see this term's report sheet (or stop them). */
export async function setResultsReleased(id: string, released: boolean): Promise<void> {
  const { error } = await serviceClient().from("terms").update({ results_released: released }).eq("id", id);
  if (error) throw new Error(error.message);
}

export async function getCurrentTerm(): Promise<Term | null> {
  const { data } = await serviceClient()
    .from("terms")
    .select(TERM_SELECT)
    .eq("is_current", true)
    .maybeSingle();
  return data ? mapTerm(data) : null;
}

export async function getTermById(id: string): Promise<Term | null> {
  const { data } = await serviceClient()
    .from("terms")
    .select(TERM_SELECT)
    .eq("id", id)
    .maybeSingle();
  return data ? mapTerm(data) : null;
}

/** The terms whose results an admin has released to pupils. */
export async function releasedTermIds(): Promise<Set<string>> {
  const { data, error } = await serviceClient().from("terms").select("id").eq("results_released", true);
  if (error) throw new Error(error.message);
  return new Set((data ?? []).map((r) => r.id as string));
}
