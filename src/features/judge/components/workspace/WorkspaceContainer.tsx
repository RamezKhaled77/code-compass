import { CodeEditorPanel } from "@/features/judge/components/workspace/CodeEditorPanel";
import { TraceSection } from "@/features/judge/components/workspace/TraceSection";
import { VerdictSection } from "@/features/judge/components/workspace/VerdictSection";
import type { EngineKind } from "@/features/judge/types";
import { ShareButton } from "@/shared/components/ShareButton";
import { makeShareDraft } from "@/shared/lib/community-share";
import type { Problem, SubmissionResponse, TraceResponse } from "@/shared/types/cp";

// Composes the code editor, current trace, and latest verdict for the judge workspace.
export function WorkspaceContainer({
  code,
  connected,
  copied,
  running,
  submission,
  submissionEngine,
  submissionContext,
  traceProblemId,
  traceStdin,
  trace,
  traceEngine,
  traceProblemTitle,
  tracedSource,
  tracing,
  onCloseTrace,
  onCodeChange,
  onCopy,
  onReset,
  onRun,
  onVisualize,
  customInput,
  onRevealLine,
  onEditorMount,
}: {
  code: string;
  connected: boolean;
  copied: boolean;
  running: boolean;
  submission: SubmissionResponse | null;
  submissionEngine: EngineKind;
  submissionContext: {
    code: string;
    problem: Problem;
    isPlayground: boolean;
    stdin: string;
  } | null;
  traceProblemId: string | null;
  traceStdin: string | undefined;
  trace: TraceResponse | null;
  traceEngine: EngineKind;
  traceProblemTitle: string;
  tracedSource: string;
  tracing: boolean;
  onCloseTrace: () => void;
  onCodeChange: (value: string) => void;
  onCopy: () => void;
  onReset: () => void;
  onRun: () => void;
  onVisualize: () => void;
  customInput: string;
  onRevealLine: (line: number) => void;
  onEditorMount: import("@monaco-editor/react").OnMount;
}) {
  const matchingTrace =
    submissionContext &&
    trace &&
    tracedSource === submissionContext.code &&
    traceStdin === submissionContext.stdin &&
    traceProblemTitle === submissionContext.problem.title &&
    (submissionContext.isPlayground
      ? traceProblemId === null
      : traceProblemId === submissionContext.problem.id);
  return (
    <section className="min-w-0 space-y-4">
      <CodeEditorPanel
        code={code}
        copied={copied}
        running={running}
        tracing={tracing}
        onCodeChange={onCodeChange}
        onCopy={onCopy}
        onReset={onReset}
        onRun={onRun}
        onVisualize={onVisualize}
        onEditorMount={onEditorMount}
      />
      {trace && (
        <TraceSection
          trace={trace}
          engine={traceEngine}
          source={tracedSource}
          problemTitle={traceProblemTitle}
          onClose={onCloseTrace}
          share={
            <ShareButton
              prepare={() =>
                makeShareDraft(
                  {
                    code: tracedSource,
                    problemId: traceProblemId,
                    problemTitle: traceProblemTitle,
                    verdict: trace.verdict ?? (matchingTrace ? submission?.verdict : undefined),
                  },
                  trace,
                  traceEngine,
                )
              }
            />
          }
        />
      )}
      <VerdictSection
        connected={connected}
        running={running}
        submission={submission}
        submissionEngine={submissionEngine}
        share={
          submission &&
          submission.verdict !== "AC" &&
          submissionContext && (
            <ShareButton
              prepare={() =>
                makeShareDraft(
                  {
                    code: submissionContext.code,
                    problemId: submissionContext.isPlayground ? null : submissionContext.problem.id,
                    problemTitle: submissionContext.problem.title,
                    verdict: submission.verdict,
                  },
                  matchingTrace ? trace : null,
                  traceEngine,
                )
              }
            />
          )
        }
        code={code}
        customInput={customInput}
        onRevealLine={onRevealLine}
      />
    </section>
  );
}
