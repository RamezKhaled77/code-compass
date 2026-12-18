"use client";

import type { CompetitionOverview } from "@/features/competition/types";
import { formatResetCountdown, secondsUntil } from "@/features/competition/utils";
import { useNow } from "@/shared/hooks/use-now";

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <dt className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
        {label}
      </dt>
      <dd className="mt-1 font-display text-2xl font-bold tabular-nums">{value}</dd>
    </div>
  );
}

export function TodayBand({ overview }: { overview: CompetitionOverview }) {
  const now = useNow(1000);
  const remaining = secondsUntil(overview.daily.resetsAt, now);
  const dateLabel = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${overview.daily.date}T00:00:00Z`));

  return (
    <section className="panel-raised flex flex-col gap-5 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
      <div>
        <p className="font-mono text-xs font-semibold uppercase tracking-[0.18em] text-primary">
          Today&apos;s gauntlet
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold sm:text-3xl">{dateLabel}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          One question per level. Resets in{" "}
          <span className="font-mono font-semibold text-foreground">
            {formatResetCountdown(remaining)}
          </span>
          .
        </p>
      </div>
      <dl className="grid grid-cols-3 gap-4 sm:gap-8">
        <Stat label="Points" value={overview.stats?.totalPoints ?? 0} />
        <Stat label="Solved" value={overview.stats?.solved ?? 0} />
        <Stat label="Rank" value={overview.stats?.rank ? `#${overview.stats.rank}` : "—"} />
      </dl>
    </section>
  );
}
