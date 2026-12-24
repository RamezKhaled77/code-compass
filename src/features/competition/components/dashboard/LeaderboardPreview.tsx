import { ArrowRight } from "lucide-react";
import Link from "next/link";

import type { LeaderboardEntry } from "@/features/competition/types";
import { formatPoints } from "@/features/competition/utils";
import { Button } from "@/shared/components/ui/button";

export function LeaderboardPreview({ entries }: { entries: LeaderboardEntry[] }) {
  return (
    <section className="panel-raised p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-lg font-bold">Race sheet</h2>
        <Button asChild size="sm" variant="outline" className="gap-1.5">
          <Link href="/competition/leaderboard">
            Full board <ArrowRight aria-hidden="true" />
          </Link>
        </Button>
      </div>
      {entries.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">
          No attempts yet. Be the first on the board.
        </p>
      ) : (
        <ol className="mt-4 divide-y divide-ink/10">
          {entries.map((entry) => (
            <li key={entry.username} className="flex items-center gap-3 py-2">
              <span className="grid size-7 shrink-0 place-items-center border-[1.5px] border-ink bg-band font-mono text-xs font-bold">
                {entry.rank}
              </span>
              <span className="min-w-0 flex-1 truncate font-medium">{entry.username}</span>
              <span className="font-mono text-sm font-semibold tabular-nums">
                {formatPoints(entry.points)}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
