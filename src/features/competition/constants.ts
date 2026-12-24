import type { CompetitionLevel } from "@/features/competition/types";

export const COMPETITION_LEVELS: CompetitionLevel[] = ["easy", "medium", "hard"];

export const LEVEL_META: Record<
  CompetitionLevel,
  { label: string; rung: string; tagline: string; basePoints: number }
> = {
  easy: {
    label: "Easy",
    rung: "Rung 1",
    tagline: "Warm-ups: read, complete, and repair short programs.",
    basePoints: 100,
  },
  medium: {
    label: "Medium",
    rung: "Rung 2",
    tagline: "STL, searching, sorting, and data-flow thinking.",
    basePoints: 200,
  },
  hard: {
    label: "Hard",
    rung: "Rung 3",
    tagline: "Dynamic programming, graphs, and data structures.",
    basePoints: 300,
  },
};

export const QUIZ_SIZE = 20;
export const QUIZ_DURATION_SECONDS = 300;
export const QUIZ_PASS_SCORE = 14;
export const QUESTIONS_PER_LEVEL = 10;

export const ATTEMPT_DRAFTS_KEY = "cpjudge.competition.drafts";

export const COMPETITION_COPY = {
  signInTitle: "Sign in to compete",
  signInBody:
    "Qualify with a timed quiz, answer one question per level each day, and earn points for correctness and speed.",
  backendErrorTitle: "Competition is unavailable",
  backendErrorBody:
    "The competition runs on the judge backend. Start the FastAPI server and the cpjudge-runner sandbox, then try again.",
} as const;

export function isCompetitionLevel(value: string): value is CompetitionLevel {
  return COMPETITION_LEVELS.includes(value as CompetitionLevel);
}
