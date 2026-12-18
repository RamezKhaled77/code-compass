"use client";

import { ArrowRight, Check, Clock, Lock } from "lucide-react";
import Link from "next/link";

import { SignInBanner } from "@/features/competition/components/shared/SignInBanner";
import {
  CompetitionError,
  CompetitionLoading,
} from "@/features/competition/components/shared/CompetitionStates";
import { VerdictStamp } from "@/features/competition/components/shared/VerdictStamp";
import { LEVEL_META } from "@/features/competition/constants";
import { useQuiz } from "@/features/competition/hooks/useQuiz";
import type { CompetitionLevel } from "@/features/competition/types";
import { formatClock } from "@/features/competition/utils";
import { Button } from "@/shared/components/ui/button";
import { cn } from "@/shared/utils";

const OPTION_LETTERS = ["A", "B", "C", "D"];

export function QuizContainer({ level }: { level: CompetitionLevel }) {
  const {
    session,
    loading,
    error,
    errorStatus,
    answers,
    answeredCount,
    submitting,
    remainingSeconds,
    selectOption,
    submit,
  } = useQuiz(level);
  const meta = LEVEL_META[level];
  const previous = level === "hard" ? "medium" : "easy";

  const progress = session ? remainingSeconds / session.durationSeconds : 0;
  const urgent = remainingSeconds <= 15;
  const warning = remainingSeconds <= 60;

  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto max-w-6xl space-y-4 px-3 py-5 sm:px-4 sm:py-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-mono text-xs font-semibold uppercase tracking-[0.18em] text-primary">
              Qualification
            </p>
            <h1 className="font-display text-2xl font-bold sm:text-3xl">{meta.label} quiz</h1>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href={`/competition/levels/${level}`}>Back to {meta.label}</Link>
          </Button>
        </div>

        {loading ? (
          <CompetitionLoading label={`Starting the ${meta.label} quiz`} />
        ) : errorStatus === 401 ? (
          <SignInBanner nextPath={`/competition/quiz/${level}`} />
        ) : errorStatus === 403 ? (
          <section className="panel-raised space-y-3 p-5">
            <div className="flex items-center gap-2">
              <Lock className="size-5 text-primary" aria-hidden="true" />
              <h2 className="font-display text-lg font-bold">This qualification is still locked</h2>
            </div>
            <p className="text-sm text-muted-foreground">{error}</p>
            <Button asChild className="gap-1.5">
              <Link href={`/competition/levels/${previous}`}>
                Go to {LEVEL_META[previous].label} <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
          </section>
        ) : errorStatus === 409 ? (
          <section className="panel-raised space-y-3 p-5">
            <VerdictStamp label="Qualified" tone="ok" />
            <p className="text-sm text-muted-foreground">{error}</p>
            <Button asChild className="gap-1.5">
              <Link href={`/competition/levels/${level}`}>
                Open {meta.label} questions <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
          </section>
        ) : error && !session ? (
          <CompetitionError message={error} onRetry={() => window.location.reload()} />
        ) : session?.status === "active" ? (
          <>
            <div className="panel-raised sticky top-3 z-20 p-3 sm:p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Clock className="size-5 text-primary" aria-hidden="true" />
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                    Time left
                  </span>
                  <span
                    className={cn(
                      "font-display text-2xl font-bold tabular-nums",
                      urgent && "text-primary",
                    )}
                  >
                    {formatClock(remainingSeconds)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="chip bg-band font-mono">
                    {answeredCount}/{session.size} answered
                  </span>
                  <span className="chip bg-paper font-mono">{session.passScore} to pass</span>
                </div>
              </div>
              <div className="mt-3 h-2.5 overflow-hidden border-[1.5px] border-ink bg-background">
                <div
                  className={cn(
                    "h-full origin-left transition-[transform,background-color] duration-500 ease-linear",
                    urgent ? "bg-primary" : warning ? "bg-warn" : "bg-ink",
                    urgent && "animate-pulse motion-reduce:animate-none",
                  )}
                  style={{ transform: `scaleX(${progress})` }}
                  role="progressbar"
                  aria-valuenow={remainingSeconds}
                  aria-valuemin={0}
                  aria-valuemax={session.durationSeconds}
                  aria-label="Time remaining"
                />
              </div>
            </div>

            <ol className="grid items-stretch gap-4 lg:grid-cols-2">
              {session.questions.map((question, index) => (
                <li key={question.id} className="panel-raised h-full p-4">
                  <fieldset>
                    <legend className="sr-only">Question {index + 1}</legend>
                    <p className="whitespace-pre-line text-sm font-medium">
                      <span className="mr-2 font-mono text-xs text-muted-foreground">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      {question.prompt}
                    </p>
                    <div className="mt-3 space-y-2">
                      {question.options.map((option, optionIndex) => {
                        const selected = answers[question.id] === optionIndex;
                        return (
                          <label
                            key={optionIndex}
                            className={cn(
                              "flex cursor-pointer items-start gap-2 border-[1.5px] border-ink/25 bg-background p-2 text-sm transition-colors",
                              "hover:border-ink hover:bg-paper",
                              selected && "border-primary bg-primary/10 font-semibold",
                            )}
                          >
                            <input
                              type="radio"
                              name={question.id}
                              value={optionIndex}
                              checked={selected}
                              onChange={() => selectOption(question.id, optionIndex)}
                              className="sr-only"
                            />
                            <span
                              className={cn(
                                "grid size-5 shrink-0 place-items-center border-[1.5px] border-ink font-mono text-[10px] font-bold",
                                selected ? "bg-primary text-primary-foreground" : "bg-band",
                              )}
                              aria-hidden="true"
                            >
                              {selected ? (
                                <Check className="size-3" />
                              ) : (
                                OPTION_LETTERS[optionIndex]
                              )}
                            </span>
                            <span className="min-w-0 whitespace-pre-line">{option}</span>
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>
                </li>
              ))}
            </ol>

            <div className="panel-raised sticky bottom-3 z-20 flex flex-wrap items-center justify-between gap-3 p-3">
              <p className="text-sm text-muted-foreground">
                {answeredCount === session.size
                  ? "All questions answered. Submit when you're ready."
                  : `${session.size - answeredCount} unanswered — they count as wrong.`}
              </p>
              <Button onClick={() => void submit()} disabled={submitting}>
                {submitting ? "Submitting…" : "Submit qualification"}
              </Button>
            </div>
            {error && (
              <p className="panel border-primary p-3 text-sm text-primary" role="alert">
                {error}
              </p>
            )}
          </>
        ) : session ? (
          <section className="space-y-4">
            <div className="panel-raised flex flex-wrap items-center justify-between gap-4 p-5">
              <div>
                <VerdictStamp
                  label={session.passed ? "Qualified" : "Not yet"}
                  tone={session.passed ? "ok" : "primary"}
                />
                <p className="mt-3 text-sm text-muted-foreground">
                  You scored {session.score}/{session.size}. {session.passScore} correct answers are
                  required to unlock {meta.label}.
                </p>
              </div>
              <div className="flex gap-2">
                <Button asChild className="gap-1.5">
                  <Link href={`/competition/levels/${level}`}>
                    {session.passed ? "Start today's question" : "Back to level"}
                    <ArrowRight aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            </div>
            <ol className="grid items-stretch gap-4 lg:grid-cols-2">
              {session.questions.map((question, index) => {
                const result = session.results?.[index];
                return (
                  <li key={question.id} className="panel h-full p-4">
                    <p className="text-sm font-medium">
                      <span className="mr-2 font-mono text-xs text-muted-foreground">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      {question.prompt}
                    </p>
                    <div className="mt-3 space-y-2">
                      {question.options.map((option, optionIndex) => {
                        const isCorrect = result?.correct === optionIndex;
                        const isChosen = result?.chosen === optionIndex;
                        return (
                          <div
                            key={optionIndex}
                            className={cn(
                              "flex items-start gap-2 border-[1.5px] p-2 text-sm",
                              isCorrect
                                ? "border-ok-foreground bg-ok"
                                : "border-ink/20 bg-background",
                              isChosen && !isCorrect && "border-primary bg-primary/15",
                            )}
                          >
                            <span className="font-mono text-xs font-bold">
                              {OPTION_LETTERS[optionIndex]}
                            </span>
                            <span className="min-w-0 flex-1 whitespace-pre-line">{option}</span>
                            <span className="shrink-0 font-mono text-[10px] uppercase text-muted-foreground">
                              {isCorrect ? "correct" : isChosen ? "your answer" : ""}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                    {result?.explanation && (
                      <p className="mt-3 text-sm text-muted-foreground">{result.explanation}</p>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>
        ) : null}
      </div>
    </main>
  );
}
