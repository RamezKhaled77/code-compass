"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";

import {
  CompetitionError,
  CompetitionLoading,
} from "@/features/competition/components/shared/CompetitionStates";
import { useLeaderboard } from "@/features/competition/hooks/useLeaderboard";
import type { LeaderboardEntry, LeaderboardScope } from "@/features/competition/types";
import { formatPoints } from "@/features/competition/utils";
import { Button } from "@/shared/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/shared/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/components/ui/table";
import { cn } from "@/shared/utils";

function RankBadge({ rank }: { rank: number }) {
  return (
    <span
      className={cn(
        "grid size-8 place-items-center border-[1.5px] border-ink font-mono text-sm font-bold",
        rank === 1 && "bg-primary text-primary-foreground shadow-hard-sm",
        rank === 2 && "bg-ink text-paper",
        rank === 3 && "bg-warn",
        rank > 3 && "bg-band",
      )}
    >
      {rank}
    </span>
  );
}

function EntryRow({
  entry,
  index,
  reducedMotion,
}: {
  entry: LeaderboardEntry;
  index: number;
  reducedMotion: boolean | null;
}) {
  return (
    <motion.tr
      initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
      animate={reducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
      transition={{ duration: 0.25, delay: reducedMotion ? 0 : Math.min(index * 0.03, 0.3) }}
      className={cn("border-b border-ink/10", entry.isMe && "bg-highlight font-semibold")}
    >
      <TableCell className="w-12">
        <RankBadge rank={entry.rank} />
      </TableCell>
      <TableCell>
        <span className="flex items-center gap-2">
          <span className="truncate">{entry.username}</span>
          {entry.isMe && <span className="chip bg-primary text-primary-foreground">You</span>}
        </span>
      </TableCell>
      <TableCell className="text-right font-mono font-semibold tabular-nums">
        {formatPoints(entry.points)}
      </TableCell>
      <TableCell className="text-right font-mono tabular-nums">{entry.solved}</TableCell>
      <TableCell className="text-right font-mono tabular-nums">{entry.attempts}</TableCell>
    </motion.tr>
  );
}

export function LeaderboardContainer() {
  const [scope, setScope] = useState<LeaderboardScope>("all");
  const { data, loading, error, refresh } = useLeaderboard(scope);
  const reduceMotion = useReducedMotion();

  const meOutside = data?.me && !data.entries.some((entry) => entry.isMe);

  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto max-w-5xl space-y-4 px-3 py-5 sm:px-4 sm:py-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-mono text-xs font-semibold uppercase tracking-[0.18em] text-primary">
              Race sheet
            </p>
            <h1 className="font-display text-2xl font-bold sm:text-3xl">Leaderboard</h1>
          </div>
          <Tabs value={scope} onValueChange={(value) => setScope(value as LeaderboardScope)}>
            <TabsList className="border-[1.5px] border-ink bg-band">
              <TabsTrigger
                value="all"
                className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
              >
                All time
              </TabsTrigger>
              <TabsTrigger
                value="week"
                className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
              >
                This week
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        {loading ? (
          <CompetitionLoading label="Loading the leaderboard" />
        ) : error ? (
          <CompetitionError message={error} onRetry={refresh} />
        ) : data ? (
          <section className="panel-raised p-4 sm:p-5">
            <p className="text-sm text-muted-foreground">
              {data.totalCompetitors} competitor{data.totalCompetitors === 1 ? "" : "s"}
              {data.scope === "week" && data.weekStart ? ` · week of ${data.weekStart}` : ""}
            </p>
            {data.entries.length === 0 ? (
              <div className="mt-4 space-y-3">
                <p className="text-sm text-muted-foreground">
                  {data.scope === "week"
                    ? "No attempts this week yet. Be the first on the board."
                    : "No attempts yet. Be the first on the board."}
                </p>
                <Button asChild size="sm">
                  <Link href="/competition">Open today&apos;s gauntlet</Link>
                </Button>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="border-b-[1.5px] border-ink">
                    <TableHead className="w-12">Rank</TableHead>
                    <TableHead>Learner</TableHead>
                    <TableHead className="text-right">Points</TableHead>
                    <TableHead className="text-right">Solved</TableHead>
                    <TableHead className="text-right">Attempts</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.entries.map((entry, index) => (
                    <EntryRow
                      key={entry.username}
                      entry={entry}
                      index={index}
                      reducedMotion={reduceMotion}
                    />
                  ))}
                </TableBody>
              </Table>
            )}
            {meOutside && data.me && (
              <div className="mt-4 border-t-[1.5px] border-ink pt-4">
                <p className="mb-2 font-mono text-xs uppercase tracking-[0.16em] text-muted-foreground">
                  Your position
                </p>
                <Table>
                  <TableBody>
                    <EntryRow entry={data.me} index={0} reducedMotion={reduceMotion} />
                  </TableBody>
                </Table>
              </div>
            )}
          </section>
        ) : null}
      </div>
    </main>
  );
}
