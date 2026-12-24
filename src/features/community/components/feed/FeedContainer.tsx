"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { communityApi } from "@/features/community/api";
import { FeedFilters } from "@/features/community/components/feed/FeedFilters";
import { FeedRow } from "@/features/community/components/feed/FeedRow";
import { initialFilters } from "@/features/community/components/feed/filters";
import type { CommunityFeed } from "@/features/community/types";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";

export function FeedContainer() {
  const [filters, setFilters] = useState(initialFilters);
  const [page, setPage] = useState(1);
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState<{ key: string; data?: CommunityFeed; error?: string }>();
  const query = new URLSearchParams({
    sort: filters.sort,
    unanswered: String(filters.unanswered),
    page: String(page),
  });
  if (filters.problem) query.set("problem_id", filters.problem);
  if (filters.tag) query.set("tag", filters.tag);
  const queryString = query.toString();
  const requestKey = `${queryString}:${retry}`;
  const current = result?.key === requestKey ? result : undefined;
  const data = current?.data;

  useEffect(() => {
    const controller = new AbortController();
    communityApi.list(new URLSearchParams(queryString), controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setResult({ key: requestKey, data });
      },
      (error: unknown) => {
        if (!controller.signal.aborted)
          setResult({
            key: requestKey,
            error: error instanceof Error ? error.message : "Could not load questions.",
          });
      },
    );
    return () => controller.abort();
  }, [queryString, requestKey]);

  return (
    <main className="mx-auto w-full max-w-6xl space-y-6 px-4 py-7 sm:px-6 sm:py-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">Community</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Ask about a problem, share a trace, or help debug a solution.
          </p>
        </div>
        <Button asChild>
          <Link href="/community/new">
            <Plus aria-hidden="true" />
            Ask a question
          </Link>
        </Button>
      </header>
      <FeedFilters
        onChange={(next) => {
          setPage(1);
          setFilters(next);
        }}
      />
      {!current && (
        <div role="status" aria-label="Loading questions" className="space-y-2">
          {[1, 2, 3].map((row) => (
            <Skeleton key={row} className="h-24 border bg-band" />
          ))}
        </div>
      )}
      {current?.error && (
        <div
          role="alert"
          className="panel-raised flex flex-wrap items-center justify-between gap-3 p-4 text-sm"
        >
          <p>{current.error}</p>
          <Button variant="outline" onClick={() => setRetry((value) => value + 1)}>
            Try again
          </Button>
        </div>
      )}
      {data && (
        <>
          <p role="status" className="text-sm text-muted-foreground">
            {data.total} {data.total === 1 ? "question" : "questions"}
          </p>
          {data.items.length ? (
            <ul className="divide-y divide-ink/15 rounded-md border border-ink/20 bg-paper">
              {data.items.map((item) => (
                <FeedRow key={item.id} item={item} />
              ))}
            </ul>
          ) : (
            <p className="rounded-md border border-dashed border-ink/25 p-6 text-sm">
              No questions on this page. Try clearing the filters or ask a question.
            </p>
          )}
          {(page > 1 || data.has_more) && (
            <nav aria-label="Question pages" className="flex items-center justify-end gap-3">
              <Button variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)}>
                Previous
              </Button>
              <span aria-live="polite" className="text-sm tabular-nums">
                Page {page}
              </span>
              <Button variant="outline" disabled={!data.has_more} onClick={() => setPage(page + 1)}>
                Next
              </Button>
            </nav>
          )}
        </>
      )}
    </main>
  );
}
