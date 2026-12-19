"use client";

import { useEffect, useState } from "react";

import { communityApi } from "@/features/community/api";
import { BadgeChips } from "@/features/community/components/BadgeChips";
import type { Badge } from "@/features/community/types";

export function AccountBadges() {
  const [badges, setBadges] = useState<Badge[]>();
  const [error, setError] = useState(false);

  useEffect(() => {
    const abort = new AbortController();
    communityApi.badges(abort.signal).then(
      ({ badges }) => {
        if (!abort.signal.aborted) setBadges(badges);
      },
      () => {
        if (!abort.signal.aborted) setError(true);
      },
    );
    return () => abort.abort();
  }, []);

  return (
    <div
      role="status"
      className="mt-2 flex flex-wrap gap-1 text-xs font-normal text-muted-foreground"
    >
      {error ? (
        "Badges unavailable"
      ) : badges?.length ? (
        <BadgeChips badges={badges} />
      ) : badges ? (
        "No community badges yet"
      ) : (
        "Loading badges…"
      )}
    </div>
  );
}
