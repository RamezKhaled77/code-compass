"use client";

import { ArrowRight, Lock } from "lucide-react";
import Link from "next/link";

import { LEVEL_META } from "@/features/competition/constants";
import type { LevelSummary } from "@/features/competition/types";
import { Button } from "@/shared/components/ui/button";

const PREVIOUS_LEVEL = { medium: "easy", hard: "medium" } as const;

export function QuizGateCard({
  summary,
  authenticated,
}: {
  summary: LevelSummary;
  authenticated: boolean;
}) {
  const meta = LEVEL_META[summary.level];
  const previous = PREVIOUS_LEVEL[summary.level as keyof typeof PREVIOUS_LEVEL];
  const quizPath = `/competition/quiz/${summary.level}`;
  const failed = summary.quiz.today?.status === "failed";
  const active = summary.quiz.today?.status === "active";

  let label = "Take the qualification quiz";
  let href: string | null = quizPath;
  let note = "One attempt per day. Passing unlocks this level permanently.";
  if (!authenticated) {
    label = "Sign in to qualify";
    href = `/login?next=${encodeURIComponent(quizPath)}`;
    note = "Your quiz result and level unlocks are saved to your account.";
  } else if (!summary.available) {
    label = "Locked";
    href = null;
    note = `Pass the ${previous} quiz first to unlock this qualification.`;
  } else if (failed) {
    label = "Retry tomorrow";
    href = null;
    note = `You scored ${summary.quiz.today?.score ?? 0}/20 today. A new quiz unlocks at midnight.`;
  } else if (active) {
    label = "Resume quiz";
    note = "The timer is already running — finish before it reaches zero.";
  }

  return (
    <section className="panel-raised space-y-4 p-5">
      <div className="flex items-center gap-2">
        <Lock className="size-5 text-primary" aria-hidden="true" />
        <h2 className="font-display text-lg font-bold">Qualification required</h2>
      </div>
      <p className="text-sm text-muted-foreground">
        Pass the {meta.label} quiz to unlock the ten daily questions on this rung.
      </p>
      <ul className="grid gap-3 sm:grid-cols-3">
        {[
          ["20", "questions"],
          ["5:00", "minutes"],
          ["14", "correct to pass"],
        ].map(([value, caption]) => (
          <li key={caption} className="border-[1.5px] border-ink bg-background p-3">
            <span className="font-display text-2xl font-bold">{value}</span>
            <span className="ml-2 text-sm text-muted-foreground">{caption}</span>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-3">
        {href ? (
          <Button asChild className="gap-1.5">
            <Link href={href}>
              {label} <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        ) : (
          <Button disabled>{label}</Button>
        )}
        <p className="text-sm text-muted-foreground">{note}</p>
      </div>
    </section>
  );
}
