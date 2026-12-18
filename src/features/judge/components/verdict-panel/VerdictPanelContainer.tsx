import { ComplexityPanel } from "@/features/judge/components/ComplexityPanel";
import { CompileErrorPanel } from "@/features/judge/components/verdict-panel/CompileErrorPanel";
import { CompilerWarning } from "@/features/judge/components/verdict-panel/CompilerWarning";
import { VerdictBadge } from "@/features/judge/components/verdict-panel/VerdictBadge";
import { VerdictTestRow } from "@/features/judge/components/verdict-panel/VerdictTestRow";
import type { SubmissionResponse } from "@/shared/types/cp";

// Composes the verdict summary, compiler diagnostics, and individual test results.
export function VerdictPanelContainer({ data }: { data: SubmissionResponse }) {
  const passed = data.results.filter((result) => result.status === "AC").length;

  if (data.verdict === "CE") {
    return (
      <div className="space-y-3">
        <CompileErrorPanel compilerOutput={data.compiler_output} />
        {data.complexity && <ComplexityPanel estimate={data.complexity} />}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <VerdictBadge verdict={data.verdict} full />
        <span className="text-xs text-muted-foreground">
          {passed}/{data.results.length} test cases passed
        </span>
      </div>
      {data.complexity && <ComplexityPanel estimate={data.complexity} />}
      {data.compiler_output?.trim() && <CompilerWarning output={data.compiler_output.trim()} />}
      <div className="space-y-2">
        {data.results.map((result) => (
          <VerdictTestRow key={result.index} result={result} />
        ))}
      </div>
    </div>
  );
}
