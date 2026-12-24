import { apiRequest } from "@/services/api";
import type {
  CompetitionAttempt,
  CompetitionLevel,
  CompetitionOverview,
  LeaderboardResponse,
  LeaderboardScope,
  LevelDetail,
  QuizSession,
} from "@/features/competition/types";

export const competitionApi = {
  overview: () => apiRequest<CompetitionOverview>("/api/competition/overview"),
  level: (level: CompetitionLevel) => apiRequest<LevelDetail>(`/api/competition/levels/${level}`),
  startAttempt: (level: CompetitionLevel) =>
    apiRequest<CompetitionAttempt>(`/api/competition/levels/${level}/attempt`, { method: "POST" }),
  attempt: (attemptId: string) =>
    apiRequest<CompetitionAttempt>(`/api/competition/attempts/${attemptId}`),
  submitAttempt: (attemptId: string, code: string) =>
    apiRequest<CompetitionAttempt>(`/api/competition/attempts/${attemptId}/submit`, {
      method: "POST",
      body: JSON.stringify({ code }),
    }),
  revealAttempt: (attemptId: string) =>
    apiRequest<CompetitionAttempt>(`/api/competition/attempts/${attemptId}/reveal`, {
      method: "POST",
    }),
  startQuiz: (level: CompetitionLevel) =>
    apiRequest<QuizSession>(`/api/competition/quiz/${level}/start`, { method: "POST" }),
  submitQuiz: (level: CompetitionLevel, sessionId: string, answers: Record<string, number>) =>
    apiRequest<QuizSession>(`/api/competition/quiz/${level}/submit`, {
      method: "POST",
      body: JSON.stringify({ session_id: sessionId, answers }),
    }),
  leaderboard: (scope: LeaderboardScope) =>
    apiRequest<LeaderboardResponse>(`/api/competition/leaderboard?scope=${scope}`),
};
