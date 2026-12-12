/**
 * How a pupil's time on a portal test reads to their teacher (0024): how
 * long they took, and how often (and how long) they left the test for
 * another app or tab. Shared by the Sittings panel and the Results tab.
 */

/** "3 min 10 s", "45 s", "4 min". */
const formatDuration = (seconds: number) => {
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return m === 0 ? `${s} s` : s === 0 ? `${m} min` : `${m} min ${s} s`;
};

/** "Took 23 min 10 s", or null for results from before this was recorded. */
export function timeTaken(startedAt: string | null, submittedAt: string): string | null {
  if (!startedAt) return null;
  return `Took ${formatDuration(Math.max(0, (Date.parse(submittedAt) - Date.parse(startedAt)) / 1000))}`;
}

/**
 * "Stayed on the test", or "Left the test 3 times (4 min away)"; null for
 * results from before this was recorded. `worrying` is true when they left.
 */
export function describeLeaving(leftCount: number | null, awaySeconds: number | null): { text: string; worrying: boolean } | null {
  if (leftCount === null) return null;
  if (leftCount === 0) return { text: "Stayed on the test", worrying: false };
  const times = leftCount === 1 ? "once" : `${leftCount} times`;
  return { text: `Left the test ${times}${awaySeconds ? ` (${formatDuration(awaySeconds)} away)` : ""}`, worrying: true };
}

/** The words of an invigilator's alert: "Ada Obi left the test", and "3 times now" from the second time on. */
export function leaveAlertText(name: string, count: number): { headline: string; times: string } {
  return { headline: `${name} left the test`, times: count > 1 ? `${count} times now` : "" };
}
