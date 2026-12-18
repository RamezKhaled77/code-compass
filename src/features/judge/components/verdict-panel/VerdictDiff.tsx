import { DiffColumn } from "@/features/judge/components/verdict-panel/DiffColumn";
import type { TestResult } from "@/shared/types/cp";

export function VerdictDiff({ result }: { result: TestResult }) {
  const expected = (result.expected ?? "").split("\n");
  const actual = (result.actual ?? "").split("\n");

  return (
    <div className="grid gap-2 text-xs sm:grid-cols-2">
      <DiffColumn label="Expected" mine={expected} other={actual} />
      <DiffColumn label="Actual" mine={actual} other={expected} />
    </div>
  );
}
