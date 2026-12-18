import type { TestResult, Verdict } from "@/shared/types/cp";

export type CompetitionLevel = "easy" | "medium" | "hard";
export type AttemptState = "active" | "solved" | "revealed" | "expired";
export type QuizStatus = "active" | "passed" | "failed";
export type QuestionStatus = "upcoming" | "active" | "solved" | "attempted";
export type LeaderboardScope = "all" | "week";

export interface CompetitionExample {
  input: string;
  expected: string;
}

export interface CompetitionQuestion {
  id: string;
  level: CompetitionLevel;
  position: number;
  title: string;
  kind: "complete" | "fix";
  statement: string;
  starter: string;
  timeLimitMs: number;
  memoryMb: number;
  basePoints: number;
  testsTotal: number;
  examples: CompetitionExample[];
  solution?: string;
  explanation?: string;
}

export interface AttemptSubmission {
  id: number;
  verdict: Verdict;
  testsPassed: number;
  testsTotal: number;
  points: number;
  createdAt: string;
}

export interface AttemptLatest {
  verdict: Verdict;
  compilerOutput: string;
  results: TestResult[];
  testsPassed: number;
  testsTotal: number;
  points: number;
}

export interface CompetitionAttempt {
  id: string;
  level: CompetitionLevel;
  questionId: string;
  date: string;
  state: AttemptState;
  startedAt: string;
  finishedAt: string | null;
  submissions: number;
  failedSubmissions: number;
  testsPassed: number;
  testsTotal: number;
  points: number;
  elapsedMs: number;
  remainingSubmissions: number;
  question: CompetitionQuestion;
  history: AttemptSubmission[];
  latest: AttemptLatest | null;
  ended?: boolean;
  awarded?: number;
}

export interface QuizToday {
  sessionId: string;
  status: QuizStatus;
  score: number | null;
  passed: boolean;
}

export interface LevelSummary {
  level: CompetitionLevel;
  label: string;
  basePoints: number;
  unlocked: boolean;
  available: boolean;
  totalQuestions: number;
  attempted: number;
  solved: number;
  complete: boolean;
  todayAttempt: CompetitionAttempt | null;
  nextQuestion: { id: string; title: string; position: number } | null;
  canStart: boolean;
  quiz: {
    passed: boolean;
    available: boolean;
    canStart: boolean;
    today: QuizToday | null;
  };
}

export interface LevelQuestion {
  id: string;
  position: number;
  title: string;
  kind: "complete" | "fix";
  status: QuestionStatus;
  points: number;
  date: string | null;
  review?: {
    statement: string;
    starter: string;
    solution: string;
    explanation: string;
  };
}

export interface LevelDetail extends LevelSummary {
  questions: LevelQuestion[];
}

export interface LeaderboardEntry {
  rank: number;
  username: string;
  points: number;
  solved: number;
  attempts: number;
  isMe?: boolean;
}

export interface CompetitionOverview {
  authenticated: boolean;
  daily: { date: string; resetsAt: string; questionsPerLevel: number };
  levels: LevelSummary[];
  stats: { totalPoints: number; solved: number; attempted: number; rank: number | null } | null;
  leaderboardPreview: LeaderboardEntry[];
}

export interface LeaderboardResponse {
  scope: LeaderboardScope;
  weekStart: string | null;
  totalCompetitors: number;
  entries: LeaderboardEntry[];
  me: LeaderboardEntry | null;
}

export interface QuizQuestion {
  id: string;
  prompt: string;
  options: string[];
}

export interface QuizResult {
  questionId: string;
  correct: number;
  chosen: number | null;
  explanation: string;
}

export interface QuizSession {
  sessionId: string;
  level: CompetitionLevel;
  status: QuizStatus;
  size: number;
  passScore: number;
  durationSeconds: number;
  startedAt: string;
  expiresAt: string;
  submittedAt: string | null;
  score: number | null;
  passed: boolean;
  questions: QuizQuestion[];
  results?: QuizResult[];
}
