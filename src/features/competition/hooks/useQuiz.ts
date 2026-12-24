"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { competitionApi } from "@/features/competition/api";
import type { CompetitionLevel, QuizSession } from "@/features/competition/types";
import { secondsUntil } from "@/features/competition/utils";
import { ApiError } from "@/services/api";
import { useNow } from "@/shared/hooks/use-now";
import { useSession } from "@/shared/hooks/use-session";

export function useQuiz(level: CompetitionLevel) {
  const { user, status: sessionStatus } = useSession();
  const [session, setSession] = useState<QuizSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitting, setSubmitting] = useState(false);
  const autoSubmittedRef = useRef(false);

  const submit = useCallback(async () => {
    if (!session || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const next = await competitionApi.submitQuiz(level, session.sessionId, answers);
      setSession(next);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not submit the quiz.");
    } finally {
      setSubmitting(false);
    }
  }, [level, session, submitting, answers]);

  useEffect(() => {
    if (sessionStatus === "loading") return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setErrorStatus(null);
    setAnswers({});
    autoSubmittedRef.current = false;
    competitionApi
      .startQuiz(level)
      .then((next) => {
        if (!cancelled) setSession(next);
      })
      .catch((cause: unknown) => {
        if (cancelled) return;
        setError(cause instanceof Error ? cause.message : "Could not start the quiz.");
        setErrorStatus(cause instanceof ApiError ? cause.status : null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [level, sessionStatus, user?.id]);

  const now = useNow(1000);
  const remainingSeconds = session?.status === "active" ? secondsUntil(session.expiresAt, now) : 0;

  useEffect(() => {
    if (session?.status !== "active" || remainingSeconds > 0 || autoSubmittedRef.current) return;
    autoSubmittedRef.current = true;
    void submit();
  }, [remainingSeconds, session, submit]);

  const selectOption = useCallback((questionId: string, choice: number) => {
    setAnswers((current) => ({ ...current, [questionId]: choice }));
  }, []);

  return {
    session,
    loading,
    error,
    errorStatus,
    answers,
    answeredCount: Object.keys(answers).length,
    submitting,
    remainingSeconds,
    selectOption,
    submit,
  };
}
