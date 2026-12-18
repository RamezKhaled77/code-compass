"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { competitionApi } from "@/features/competition/api";
import type { CompetitionOverview } from "@/features/competition/types";
import { useSession } from "@/shared/hooks/use-session";

export function useCompetitionOverview() {
  const { user, status } = useSession();
  const [data, setData] = useState<CompetitionOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  const refresh = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    setError(null);
    try {
      const next = await competitionApi.overview();
      if (id === requestId.current) setData(next);
    } catch (cause) {
      if (id === requestId.current) {
        setError(cause instanceof Error ? cause.message : "Could not load the competition.");
      }
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (status === "loading") return;
    void refresh();
  }, [refresh, status, user?.id]);

  return { data, loading, error, refresh, sessionStatus: status };
}
