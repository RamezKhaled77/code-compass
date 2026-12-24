import type { ReactNode } from "react";

import { Loader2 } from "lucide-react";

import { EngineBadge } from "@/features/judge/components/EngineBadge";
import { VerdictPanelContainer } from "@/features/judge/components/verdict-panel/VerdictPanelContainer";
import type { EngineKind } from "@/features/judge/types";
import type { SubmissionResponse } from "@/shared/types/cp";

export function VerdictSection({
  connected,
  running,
  submission,
  submissionEngine,
  share,
  code,
  customInput,
  onRevealLine,
}: {
  connected: boolean;
  running: boolean;
  submission: SubmissionResponse | null;
  submissionEngine: EngineKind;
  share: ReactNode;
  code: string;
  customInput: string;
  onRevealLine: (line: number) => void;
}) {
  return (
    <div className="panel-raised space-y-3 p-3">
      <h2 className="flex flex-wrap items-center gap-2 font-display text-sm font-bold">
        Verdict
        {!running && submission && <EngineBadge engine={submissionEngine} />}
      </h2>
      {running && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
          {connected
            ? "Compiling and running test cases in a sandbox…"
            : "Running test cases in the browser engine…"}
        </div>
      )}
      {!running && submission && (
        <>
          <VerdictPanelContainer
            data={submission}
            code={code}
            customInput={customInput}
            engine={submissionEngine}
            onRevealLine={onRevealLine}
          />
          {share}
        </>
      )}
      {!running && !submission && (
        <p className="text-xs text-muted-foreground">
          Hit <strong>Run</strong> to judge against every test case, or <strong>Visualize</strong>{" "}
          to step through execution{connected ? " under GDB." : " with the trace player."} Press{" "}
          <kbd className="chip bg-band font-mono">?</kbd> for shortcuts.
        </p>
      )}
    </div>
  );
}
