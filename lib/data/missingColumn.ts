import "server-only";

/**
 * Whether a database error says a column isn't there yet, because the
 * migration that adds it hasn't been run (migrations are run by hand).
 * Used to save or read without the newer columns instead of failing.
 * PostgREST answers PGRST204 ("Could not find the '…' column"); Postgres 42703.
 */
export function missingColumn(error: unknown, columns: RegExp): boolean {
  const e = error as { code?: string; message?: string } | null;
  return !!e && (e.code === "PGRST204" || e.code === "42703") && columns.test(e.message ?? "");
}
