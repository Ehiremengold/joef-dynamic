import { describeLeaving } from "@/lib/integrity";

/** "Left the test 3 times (4 min away)" in red, or "Stayed on the test"; nothing for results from before it was recorded. */
export default function LeftTheTest({ leftCount, awaySeconds }: { leftCount: number | null; awaySeconds: number | null }) {
  const left = describeLeaving(leftCount, awaySeconds);
  if (!left) return null;
  return (
    <p data-tour="sitting-left" className={`text-[13px] ${left.worrying ? "font-semibold text-brand-red" : "text-pewter"}`}>
      {left.text}
    </p>
  );
}
