import type { RefObject } from "react";

import { ProgramOutput } from "@/features/judge/components/problem-sidebar/ProgramOutput";

export function VisualizationPanel({
  expectedOutput,
  inputRef,
  isCompileError,
  isPlayground,
  programOutput,
  running,
  traceInput,
  onExpectedOutputChange,
  onTraceInputChange,
}: {
  expectedOutput: string;
  inputRef: RefObject<HTMLTextAreaElement | null>;
  isCompileError: boolean;
  isPlayground: boolean;
  programOutput: string | null;
  running: boolean;
  traceInput: string;
  onExpectedOutputChange: (value: string) => void;
  onTraceInputChange: (value: string) => void;
}) {
  return (
    <div className="panel-raised space-y-2 p-3">
      <label htmlFor="trace-input" className="font-display text-xs font-bold">
        {isPlayground ? "Custom input (stdin)" : "Visualization input"}
      </label>
      <p className="text-[11px] text-muted-foreground">
        {isPlayground
          ? "Type your own input — it is fed to your program on Run and Visualize."
          : "Keep it small — tracing steps line by line and caps at 2000 steps."}
      </p>
      <textarea
        id="trace-input"
        ref={inputRef}
        value={traceInput}
        onChange={(event) => onTraceInputChange(event.target.value)}
        rows={3}
        spellCheck={false}
        placeholder={isPlayground ? "your input here…" : undefined}
        className="panel w-full resize-y p-2 font-mono text-base outline-none focus:ring-2 focus:ring-ring lg:text-xs"
      />
      {isPlayground && (
        <>
          <label htmlFor="expected-output" className="block pt-1 font-display text-xs font-bold">
            Expected output <span className="font-normal text-muted-foreground">(optional)</span>
          </label>
          <textarea
            id="expected-output"
            value={expectedOutput}
            onChange={(event) => onExpectedOutputChange(event.target.value)}
            rows={3}
            spellCheck={false}
            placeholder="Leave empty to just check it runs"
            className="panel w-full resize-y p-2 font-mono text-base outline-none focus:ring-2 focus:ring-ring lg:text-xs"
          />
        </>
      )}
      <ProgramOutput output={programOutput} isCompileError={isCompileError} running={running} />
    </div>
  );
}
