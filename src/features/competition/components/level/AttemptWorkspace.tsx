"use client";

import { useState } from "react";
import { Eye, Play, Timer } from "lucide-react";

import { CountUp } from "@/features/competition/components/shared/CountUp";
import { VerdictStamp } from "@/features/competition/components/shared/VerdictStamp";
import type { CompetitionAttempt } from "@/features/competition/types";
import {
  elapsedSeconds,
  formatClock,
  loadAttemptDrafts,
  saveAttemptDraft,
} from "@/features/competition/utils";
import { CodeEditorContainer } from "@/shared/components/code-editor/CodeEditorContainer";
import { Button } from "@/shared/components/ui/button";
import { useNow } from "@/shared/hooks/use-now";
import { VERDICT_LABEL } from "@/shared/types/cp";
import { cn } from "@/shared/utils";

const STATE_LABEL = { solved: "Accepted", revealed: "Revealed", expired: "Expired" } as const;

export function AttemptWorkspace({
  attempt,
  submitting,
  revealing,
  onSubmit,
  onReveal,
}: {
  attempt: CompetitionAttempt;
  submitting: boolean;
  revealing: boolean;
  onSubmit: (code: string) => void;
  onReveal: () => void;
}) {
  const [code, setCode] = useState(
    () => loadAttemptDrafts()[attempt.id] ?? attempt.question.starter,
  );
  const now = useNow(1000);
  const finished = attempt.state !== "active";
  const elapsed = finished
    ? Math.round(attempt.elapsedMs / 1000)
    : elapsedSeconds(attempt.startedAt, now);
  const latest = attempt.latest;

  const updateCode = (next: string) => {
    setCode(next);
    saveAttemptDraft(attempt.id, next);
  };

  return (
    <section className="grid items-start gap-4 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
      <div className="space-y-4">
        <div className="panel-raised space-y-3 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="chip bg-band">
              {attempt.question.kind === "complete" ? "Complete the code" : "Fix the bug"}
            </span>
            <span className="chip bg-paper font-mono">{attempt.question.basePoints} pts</span>
          </div>
          <h2 className="font-display text-xl font-bold">{attempt.question.title}</h2>
          <p className="whitespace-pre-line text-sm text-muted-foreground">
            {attempt.question.statement}
          </p>
          <div className="space-y-2">
            {attempt.question.examples.map((example, index) => (
              <div
                key={index}
                className="border-[1.5px] border-ink/20 bg-background p-2 font-mono text-xs"
              >
                <p className="text-muted-foreground">Example {index + 1}</p>
                <pre className="mt-1 whitespace-pre-wrap">in: {example.input}</pre>
                <pre className="whitespace-pre-wrap">out: {example.expected}</pre>
              </div>
            ))}
          </div>
          <p className="font-mono text-xs text-muted-foreground">
            {attempt.question.timeLimitMs} ms · {attempt.question.memoryMb} MB ·{" "}
            {attempt.question.testsTotal} tests
          </p>
        </div>

        <div className="panel-raised flex flex-wrap items-center gap-3 p-3 font-mono text-sm">
          <span className="inline-flex items-center gap-1.5">
            <Timer className="size-4" aria-hidden="true" /> {formatClock(elapsed)}
          </span>
          <span className="text-muted-foreground">
            {attempt.remainingSubmissions} submissions left
          </span>
        </div>
      </div>

      <div className="space-y-4">
        <div className="panel-raised overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b-[1.5px] border-ink bg-band px-3 py-2">
            <span className="font-mono text-xs font-semibold">main.cpp</span>
            <div className="flex gap-2">
              {!finished && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={onReveal}
                  disabled={revealing || submitting}
                  className="gap-1.5"
                >
                  <Eye aria-hidden="true" /> {revealing ? "Revealing…" : "Reveal solution"}
                </Button>
              )}
              <Button
                size="sm"
                onClick={() => onSubmit(code)}
                disabled={submitting || finished || !code.trim()}
                className="gap-1.5"
              >
                <Play aria-hidden="true" /> {submitting ? "Judging…" : "Run tests"}
              </Button>
            </div>
          </div>
          <div className="h-[380px]">
            <CodeEditorContainer value={code} onChange={updateCode} />
          </div>
        </div>

        {latest && (
          <div className="panel-raised space-y-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className={cn("chip border-ink", latest.verdict === "AC" ? "bg-ok" : "bg-warn")}
              >
                {VERDICT_LABEL[latest.verdict]}
              </span>
              <span className="font-mono text-sm">
                {latest.testsPassed}/{latest.testsTotal} tests · +{latest.points} pts
              </span>
            </div>
            {latest.compilerOutput && (
              <pre className="max-h-32 overflow-auto border-[1.5px] border-ink/20 bg-background p-2 font-mono text-xs">
                {latest.compilerOutput}
              </pre>
            )}
            <ol className="space-y-2">
              {latest.results.map((result) => (
                <li
                  key={result.index}
                  className="border-[1.5px] border-ink/20 bg-background p-2 font-mono text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">Test {result.index + 1}</span>
                    <span className={cn("chip", result.status === "AC" ? "bg-ok" : "bg-warn")}>
                      {result.status}
                    </span>
                  </div>
                  <pre className="mt-1 whitespace-pre-wrap">in: {result.input}</pre>
                  <pre className="whitespace-pre-wrap">expected: {result.expected}</pre>
                  <pre className="whitespace-pre-wrap">actual: {result.actual}</pre>
                </li>
              ))}
            </ol>
          </div>
        )}

        {finished && attempt.question.solution && (
          <div className="panel-raised space-y-4 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <VerdictStamp
                label={STATE_LABEL[attempt.state as keyof typeof STATE_LABEL] ?? "Finished"}
                tone={
                  attempt.state === "solved"
                    ? "ok"
                    : attempt.state === "revealed"
                      ? "primary"
                      : "muted"
                }
              />
              <div className="text-right">
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                  Question score
                </p>
                <p className="font-display text-3xl font-bold text-primary">
                  <CountUp value={attempt.points} />
                </p>
              </div>
            </div>
            {attempt.question.explanation && (
              <p className="text-sm text-muted-foreground">{attempt.question.explanation}</p>
            )}
            <div>
              <h3 className="font-display text-sm font-bold">Reference solution</h3>
              <pre className="mt-2 max-h-80 overflow-auto border-[1.5px] border-ink bg-background p-3 font-mono text-xs leading-5">
                {attempt.question.solution}
              </pre>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
