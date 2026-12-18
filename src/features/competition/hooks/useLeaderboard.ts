"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { competitionApi } from "@/features/competition/api";
import type { LeaderboardResponse, LeaderboardScope } from "@/features/competition/types";
import { useSession } from "@/shared/hooks/use-session";

export function useLeaderboard(scope: LeaderboardScope) {
  const { user, status } = useSession();
  const [data, setData] = useState<LeaderboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  const refresh = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    setError(null);
    try {
      const next = await competitionApi.leaderboard(scope);
      if (id === requestId.current) setData(next);
    } catch (cause) {
      if (id === requestId.current) {
        setError(cause instanceof Error ? cause.message : "Could not load the leaderboard.");
      }
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [scope]);

  useEffect(() => {
    if (status === "loading") return;
    void refresh();
  }, [refresh, status, user?.id]);

  return { data, loading, error, refresh };
}
