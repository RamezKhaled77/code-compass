import type { RefObject } from "react";

import { ProblemList } from "@/features/judge/components/problem-sidebar/ProblemList";
import { ProblemStatement } from "@/features/judge/components/problem-sidebar/ProblemStatement";
import { VisualizationPanel } from "@/features/judge/components/problem-sidebar/VisualizationPanel";
import type { Problem } from "@/shared/types/cp";

// Composes problem navigation, the active statement, stdin controls, and program output.
export function ProblemSidebarContainer({
  expectedOutput,
  inputRef,
  isCompileError,
  isPlayground,
  problem,
  problemId,
  problems,
  programOutput,
  running,
  traceInput,
  onExpectedOutputChange,
  onProblemSelect,
  onTraceInputChange,
}: {
  expectedOutput: string;
  inputRef: RefObject<HTMLTextAreaElement | null>;
  isCompileError: boolean;
  isPlayground: boolean;
  problem: Problem | undefined;
  problemId: string;
  problems: Problem[];
  programOutput: string | null;
  running: boolean;
  traceInput: string;
  onExpectedOutputChange: (value: string) => void;
  onProblemSelect: (problem: Problem) => void;
  onTraceInputChange: (value: string) => void;
}) {
  return (
    <aside className="min-w-0 space-y-3">
      <ProblemList problems={problems} problemId={problemId} onProblemSelect={onProblemSelect} />
      {problem && <ProblemStatement problem={problem} />}
      <VisualizationPanel
        expectedOutput={expectedOutput}
        inputRef={inputRef}
        isCompileError={isCompileError}
        isPlayground={isPlayground}
        programOutput={programOutput}
        running={running}
        traceInput={traceInput}
        onExpectedOutputChange={onExpectedOutputChange}
        onTraceInputChange={onTraceInputChange}
      />
    </aside>
  );
}
