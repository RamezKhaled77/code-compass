"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { competitionApi } from "@/features/competition/api";
import type {
  CompetitionAttempt,
  CompetitionLevel,
  LevelDetail,
} from "@/features/competition/types";
import { saveAttemptDraft } from "@/features/competition/utils";
import { useSession } from "@/shared/hooks/use-session";

export function useCompetitionLevel(level: CompetitionLevel) {
  const { user, status } = useSession();
  const [detail, setDetail] = useState<LevelDetail | null>(null);
  const [attempt, setAttempt] = useState<CompetitionAttempt | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [revealing, setRevealing] = useState(false);
  const requestId = useRef(0);

  const load = useCallback(
    async (showLoading = true) => {
      const id = ++requestId.current;
      if (showLoading) setLoading(true);
      setError(null);
      try {
        const next = await competitionApi.level(level);
        if (id !== requestId.current) return;
        setDetail(next);
        setAttempt((current) =>
          current && next.todayAttempt && current.id === next.todayAttempt.id
            ? current
            : next.todayAttempt,
        );
      } catch (cause) {
        if (id === requestId.current) {
          setError(cause instanceof Error ? cause.message : "Could not load this level.");
        }
      } finally {
        if (id === requestId.current) setLoading(false);
      }
    },
    [level],
  );

  useEffect(() => {
    if (status === "loading") return;
    setAttempt(null);
    void load();
  }, [load, status, user?.id]);

  const start = useCallback(async () => {
    setStarting(true);
    setActionError(null);
    try {
      const next = await competitionApi.startAttempt(level);
      setAttempt(next);
      await load(false);
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "Could not start today's question.");
    } finally {
      setStarting(false);
    }
  }, [level, load]);

  const submit = useCallback(
    async (code: string) => {
      if (!attempt) return;
      setSubmitting(true);
      setActionError(null);
      saveAttemptDraft(attempt.id, code);
      try {
        const next = await competitionApi.submitAttempt(attempt.id, code);
        setAttempt(next);
        if (next.ended) await load(false);
      } catch (cause) {
        setActionError(cause instanceof Error ? cause.message : "Could not grade your code.");
      } finally {
        setSubmitting(false);
      }
    },
    [attempt, load],
  );

  const reveal = useCallback(async () => {
    if (!attempt) return;
    setRevealing(true);
    setActionError(null);
    try {
      const next = await competitionApi.revealAttempt(attempt.id);
      setAttempt(next);
      await load(false);
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "Could not reveal the solution.");
    } finally {
      setRevealing(false);
    }
  }, [attempt, load]);

  return {
    detail,
    attempt,
    loading,
    error,
    actionError,
    starting,
    submitting,
    revealing,
    sessionStatus: status,
    start,
    submit,
    reveal,
    refresh: load,
  };
}
