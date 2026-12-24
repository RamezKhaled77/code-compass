"use client";

import { useState } from "react";
import Link from "next/link";

import { AttemptWorkspace } from "@/features/competition/components/level/AttemptWorkspace";
import { QuestionReviewDialog } from "@/features/competition/components/level/QuestionReviewDialog";
import { QuizGateCard } from "@/features/competition/components/level/QuizGateCard";
import {
  CompetitionError,
  CompetitionLoading,
} from "@/features/competition/components/shared/CompetitionStates";
import { LEVEL_META } from "@/features/competition/constants";
import { useCompetitionLevel } from "@/features/competition/hooks/useCompetitionLevel";
import type { LevelQuestion, LevelSummary } from "@/features/competition/types";
import { Button } from "@/shared/components/ui/button";
import { cn } from "@/shared/utils";

function StartPanel({
  summary,
  starting,
  onStart,
}: {
  summary: LevelSummary;
  starting: boolean;
  onStart: () => void;
}) {
  return (
    <section className="panel-raised flex flex-col items-start gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 className="font-display text-lg font-bold">Today&apos;s question</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {summary.nextQuestion
            ? `Next up: ${summary.nextQuestion.title}`
            : "Every question in this level is answered."}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          One question per day. Retry as often as you like; wrong runs lower the retry bonus.
        </p>
      </div>
      {summary.canStart ? (
        <Button onClick={onStart} disabled={starting}>
          {starting ? "Starting…" : "Start today's question"}
        </Button>
      ) : (
        <Button asChild variant="outline">
          <Link href="/competition">Back to the gauntlet</Link>
        </Button>
      )}
    </section>
  );
}

function QuestionGrid({
  questions,
  onReview,
}: {
  questions: LevelQuestion[];
  onReview: (question: LevelQuestion) => void;
}) {
  return (
    <section className="panel-raised p-4 sm:p-5">
      <h2 className="font-display text-lg font-bold">The ten questions</h2>
      <ol className="mt-3 divide-y divide-ink/10">
        {questions.map((question) => (
          <li key={question.id} className="flex flex-wrap items-center gap-2 py-2">
            <span className="w-7 shrink-0 font-mono text-xs text-muted-foreground">
              {String(question.position).padStart(2, "0")}
            </span>
            <span className="min-w-0 flex-1 truncate font-medium">{question.title}</span>
            <span className="chip bg-band">
              {question.kind === "complete" ? "Complete" : "Fix"}
            </span>
            <span
              className={cn(
                "chip",
                question.status === "solved" ? "bg-primary text-primary-foreground" : "bg-paper",
              )}
            >
              {question.status}
            </span>
            <span className="font-mono text-xs tabular-nums">{question.points} pts</span>
            {question.review && (
              <Button size="sm" variant="outline" onClick={() => onReview(question)}>
                Review
              </Button>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

export function LevelContainer({ level }: { level: "easy" | "medium" | "hard" }) {
  const {
    detail,
    attempt,
    loading,
    error,
    actionError,
    starting,
    submitting,
    revealing,
    sessionStatus,
    start,
    submit,
    reveal,
    refresh,
  } = useCompetitionLevel(level);
  const [review, setReview] = useState<LevelQuestion | null>(null);
  const meta = LEVEL_META[level];

  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto max-w-7xl space-y-4 px-3 py-5 sm:px-4 sm:py-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-mono text-xs font-semibold uppercase tracking-[0.18em] text-primary">
              {meta.rung}
            </p>
            <h1 className="font-display text-2xl font-bold sm:text-3xl">{meta.label} level</h1>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href="/competition">All levels</Link>
          </Button>
        </div>

        {loading || sessionStatus === "loading" ? (
          <CompetitionLoading label={`Loading ${meta.label} level`} />
        ) : error ? (
          <CompetitionError message={error} onRetry={() => void refresh()} />
        ) : detail ? (
          <>
            {!detail.unlocked && (
              <QuizGateCard summary={detail} authenticated={sessionStatus === "authenticated"} />
            )}
            {detail.unlocked &&
              (attempt ? (
                <AttemptWorkspace
                  key={attempt.id}
                  attempt={attempt}
                  submitting={submitting}
                  revealing={revealing}
                  onSubmit={(code) => void submit(code)}
                  onReveal={() => void reveal()}
                />
              ) : (
                <StartPanel summary={detail} starting={starting} onStart={() => void start()} />
              ))}
            <QuestionGrid questions={detail.questions} onReview={setReview} />
          </>
        ) : null}

        {actionError && (
          <p className="panel border-primary p-3 text-sm text-primary" role="alert">
            {actionError}
          </p>
        )}
      </div>
      <QuestionReviewDialog question={review} onClose={() => setReview(null)} />
    </main>
  );
}
