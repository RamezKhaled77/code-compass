import { DiffColumn } from "@/features/judge/components/verdict-panel/DiffColumn";
import type { TestResult } from "@/shared/types/cp";

export function VerdictDiff({ result }: { result: TestResult }) {
  const expected = (result.expected ?? "").split("\n");
  const actual = (result.actual ?? "").split("\n");

  return (
    <div className="grid grid-cols-2 gap-2 text-xs">
      <DiffColumn label="Expected" mine={expected} other={actual} />
      <DiffColumn label="Actual" mine={actual} other={expected} />
    </div>
  );
}
