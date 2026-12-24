"use client";

import { Loader2, Sparkles } from "lucide-react";
import { useState } from "react";

import { api } from "@/features/judge/api";
import { DEBUG_INSIGHTS_COPY as copy } from "@/features/judge/insights-copy";
import type { EngineKind } from "@/features/judge/types";
import type { DiagnoseResponse, SubmissionResponse } from "@/shared/types/cp";

export function FailureExplanation({
  code,
  customInput,
  data,
  engine,
  onRevealLine,
}: {
  code: string;
  customInput: string;
  data: SubmissionResponse;
  engine: EngineKind;
  onRevealLine: (line: number) => void;
}) {
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<DiagnoseResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const visibleFailure = data.results.find(
    (result) => result.status !== "AC" && !result.hidden && result.input !== null,
  );
  const hasHiddenFailure = data.results.some((result) => result.status !== "AC" && result.hidden);
  const hiddenOnly = !visibleFailure && hasHiddenFailure;
  const input = visibleFailure?.input ?? customInput;

  const diagnose = async () => {
    setLoading(true);
    setResponse(null);
    setError(null);
    try {
      setResponse(await api.diagnose(code, input));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : copy.diagnosisUnavailable);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="panel space-y-2 p-3" aria-live="polite">
      {hiddenOnly && <p className="text-xs text-muted-foreground">{copy.hiddenFailure}</p>}
      <span title={engine === "browser" ? copy.backendRequired : undefined}>
        <button
          type="button"
          onClick={() => void diagnose()}
          disabled={engine !== "backend" || loading}
          title={engine === "browser" ? copy.backendRequired : undefined}
          className="inline-flex min-h-8 items-center gap-2 rounded-md border px-3 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : (
            <Sparkles className="size-3.5" />
          )}
          {loading ? copy.diagnosing : hiddenOnly ? copy.explainCustomInput : copy.explainFailure}
        </button>
      </span>

      {error && <p className="text-xs text-destructive">{error}</p>}
      {response && !response.compiled && (
        <DiagnosticCard title={copy.diagnosisCompileFailed} raw={response.compiler_output} />
      )}
      {response?.timed_out && <DiagnosticCard title={copy.diagnosisTimedOut} />}
      {response?.compiled && !response.ran && !response.timed_out && (
        <p className="text-xs text-muted-foreground">{copy.diagnosisNotRun}</p>
      )}
      {response?.compiled &&
        response.ran &&
        !response.timed_out &&
        !response.finding &&
        response.exit_code === 0 && (
          <div className="space-y-1 text-xs">
            <p className="font-semibold">{copy.noSanitizerFinding}</p>
            <p className="text-muted-foreground">{copy.cleanDoesNotProveCorrect}</p>
          </div>
        )}
      {response?.compiled &&
        response.ran &&
        !response.timed_out &&
        !response.finding &&
        response.exit_code !== 0 && (
          <p className="text-xs text-muted-foreground">{copy.diagnosisUnknownFailure}</p>
        )}
      {response?.finding && (
        <div className="space-y-2 border-t pt-2">
          <h3 className="text-sm font-bold">{response.finding.message}</h3>
          {response.finding.line !== null && (
            <button
              type="button"
              className="text-xs font-semibold text-primary underline underline-offset-2"
              onClick={() => onRevealLine(response.finding!.line!)}
            >
              {copy.sourceLine(response.finding.line)}
            </button>
          )}
          {response.finding.explanation && (
            <p className="text-xs text-muted-foreground">{response.finding.explanation}</p>
          )}
          <DiagnosticCard title={copy.rawOutput} raw={response.finding.excerpt} />
        </div>
      )}
    </section>
  );
}

function DiagnosticCard({ title, raw }: { title: string; raw?: string }) {
  return (
    <div className="space-y-1 text-xs">
      <p className="font-semibold">{title}</p>
      {raw ? (
        <details className="rounded border bg-muted/40">
          <summary className="cursor-pointer px-2 py-1">{copy.diagnosticOutput}</summary>
          <pre className="max-h-40 overflow-auto border-t p-2 font-mono whitespace-pre-wrap">
            {raw}
          </pre>
        </details>
      ) : null}
    </div>
  );
}
