"use client";

import { ArrowRight, Lock } from "lucide-react";
import Link from "next/link";

import { LEVEL_META } from "@/features/competition/constants";
import { PunchStrip } from "@/features/competition/components/shared/PunchStrip";
import type { LevelSummary, QuestionStatus } from "@/features/competition/types";
import { Button } from "@/shared/components/ui/button";

const PREVIOUS_LEVEL = { medium: "easy", hard: "medium" } as const;

function buildStatuses(summary: LevelSummary): QuestionStatus[] {
  const statuses: QuestionStatus[] = [];
  for (let index = 0; index < summary.totalQuestions; index += 1) {
    if (index < summary.solved) statuses.push("solved");
    else if (index < summary.attempted) statuses.push("attempted");
    else statuses.push("upcoming");
  }
  if (summary.todayAttempt?.state === "active" && summary.attempted > 0) {
    statuses[summary.attempted - 1] = "active";
  }
  return statuses;
}

function getAction(summary: LevelSummary, authenticated: boolean) {
  const levelPath = `/competition/levels/${summary.level}`;
  const quizPath = `/competition/quiz/${summary.level}`;

  if (!authenticated) {
    return {
      href: `/login?next=${encodeURIComponent(levelPath)}`,
      label: "Sign in to compete",
      disabled: false,
      note: "An account tracks your points, unlocks, and rank.",
    };
  }
  if (!summary.available) {
    const previous = PREVIOUS_LEVEL[summary.level as keyof typeof PREVIOUS_LEVEL];
    return {
      href: `/competition/levels/${previous}`,
      label: "Locked",
      disabled: true,
      note: `Pass the ${previous} quiz to unlock this level.`,
    };
  }
  if (!summary.unlocked) {
    if (summary.quiz.today?.status === "active") {
      return {
        href: quizPath,
        label: "Resume quiz",
        disabled: false,
        note: "Quiz in progress — finish before the timer runs out.",
      };
    }
    if (summary.quiz.today?.status === "failed") {
      return {
        href: quizPath,
        label: "Retry tomorrow",
        disabled: true,
        note: `You scored ${summary.quiz.today.score ?? 0}/20 today. A new quiz unlocks at midnight.`,
      };
    }
    return {
      href: quizPath,
      label: "Take the quiz",
      disabled: false,
      note: "20 questions · 5:00 · 14 correct to qualify.",
    };
  }
  if (summary.todayAttempt) {
    const attempt = summary.todayAttempt;
    if (attempt.state === "active") {
      return {
        href: levelPath,
        label: "Resume question",
        disabled: false,
        note: `Today: ${attempt.question.title}`,
      };
    }
    return {
      href: levelPath,
      label: "Review question",
      disabled: false,
      note: `Today: ${attempt.question.title} · +${attempt.points} pts`,
    };
  }
  if (summary.complete) {
    return {
      href: levelPath,
      label: "Review level",
      disabled: false,
      note: "Level complete — all 10 questions answered.",
    };
  }
  return {
    href: levelPath,
    label: "Start today's question",
    disabled: false,
    note: summary.nextQuestion
      ? `Ready: ${summary.nextQuestion.title}`
      : "A new question is ready.",
  };
}

export function LevelTicket({
  summary,
  authenticated,
}: {
  summary: LevelSummary;
  authenticated: boolean;
}) {
  const meta = LEVEL_META[summary.level];
  const action = getAction(summary, authenticated);

  return (
    <article className="group h-full">
      <div className="panel-raised flex h-full flex-col gap-4 p-4 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-1 group-hover:shadow-[5px_5px_0_0_var(--ink)] motion-reduce:transition-none">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              {meta.rung}
            </p>
            <h2 className="font-display text-xl font-bold">{meta.label}</h2>
          </div>
          <span className="chip bg-band font-mono">{summary.basePoints} pts</span>
        </div>
        <p className="text-sm text-muted-foreground">{meta.tagline}</p>
        <div className="space-y-2">
          <PunchStrip statuses={buildStatuses(summary)} />
          <p className="text-xs text-muted-foreground">
            {summary.solved}/{summary.totalQuestions} solved · {summary.attempted} attempted
          </p>
        </div>
        <div className="mt-auto space-y-2">
          <p className="flex min-h-10 items-start gap-1.5 text-sm font-medium">
            {action.disabled && <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />}
            <span>{action.note}</span>
          </p>
          {action.disabled ? (
            <Button size="sm" disabled className="w-full">
              {action.label}
            </Button>
          ) : (
            <Button asChild size="sm" className="w-full gap-1.5">
              <Link href={action.href}>
                {action.label} <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}
