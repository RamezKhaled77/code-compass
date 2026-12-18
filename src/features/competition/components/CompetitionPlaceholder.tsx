import { Swords, Trophy } from "lucide-react";
import Link from "next/link";

import { Button } from "@/shared/components/ui/button";

// Temporary honest empty states until the competition backend and screens land.
export function CompetitionPlaceholder({ view }: { view: "competition" | "leaderboard" }) {
  const isLeaderboard = view === "leaderboard";
  const Icon = isLeaderboard ? Trophy : Swords;

  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto max-w-7xl px-3 py-5 sm:px-4 sm:py-6">
        <section className="panel-raised mx-auto max-w-2xl p-6 text-center sm:p-10">
          <span className="mx-auto grid size-12 place-items-center border-[1.5px] border-ink bg-primary text-primary-foreground shadow-hard-sm">
            <Icon className="size-6" aria-hidden="true" />
          </span>
          <h1 className="mt-4 text-2xl font-bold sm:text-3xl">
            {isLeaderboard ? "Leaderboard under construction" : "Competition under construction"}
          </h1>
          <p className="mx-auto mt-3 max-w-md text-sm text-muted-foreground sm:text-base">
            {isLeaderboard
              ? "Daily C++ questions will award points for correctness and speed. The first rankings appear once the competition opens."
              : "Three levels, a qualification quiz for each, one question per level per day, and points for correctness and speed. Sign in to compete when it opens."}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Button asChild>
              <Link href="/">Open the judge</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/problems">Author a problem</Link>
            </Button>
          </div>
        </section>
      </div>
    </main>
  );
}
