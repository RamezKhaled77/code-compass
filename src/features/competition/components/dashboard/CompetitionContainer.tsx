"use client";

import {
  CompetitionError,
  CompetitionLoading,
} from "@/features/competition/components/shared/CompetitionStates";
import { SignInBanner } from "@/features/competition/components/shared/SignInBanner";
import { LeaderboardPreview } from "@/features/competition/components/dashboard/LeaderboardPreview";
import { LevelTicket } from "@/features/competition/components/dashboard/LevelTicket";
import { TodayBand } from "@/features/competition/components/dashboard/TodayBand";
import { useCompetitionOverview } from "@/features/competition/hooks/useCompetitionOverview";

export function CompetitionContainer() {
  const { data, loading, error, refresh, sessionStatus } = useCompetitionOverview();

  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto max-w-7xl space-y-4 px-3 py-5 sm:px-4 sm:py-6">
        {loading || sessionStatus === "loading" ? (
          <CompetitionLoading />
        ) : error ? (
          <CompetitionError message={error} onRetry={refresh} />
        ) : data ? (
          <>
            <TodayBand overview={data} />
            {!data.authenticated && <SignInBanner nextPath="/competition" />}
            <div className="grid items-stretch gap-4 md:grid-cols-3">
              {data.levels.map((level) => (
                <LevelTicket key={level.level} summary={level} authenticated={data.authenticated} />
              ))}
            </div>
            <LeaderboardPreview entries={data.leaderboardPreview} />
          </>
        ) : null}
      </div>
    </main>
  );
}
