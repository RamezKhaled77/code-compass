import { ArrowUp, Check, ListTree, MessageSquare } from "lucide-react";
import Link from "next/link";

import { AuthorLine } from "@/features/community/components/AuthorLine";
import type { FeedItem } from "@/features/community/types";

export function FeedRow({ item }: { item: FeedItem }) {
  return (
    <li className="relative isolate grid min-w-0 items-center gap-x-5 gap-y-3 px-4 py-4 transition-colors duration-200 hover:bg-accent/10 motion-reduce:transition-none sm:grid-cols-[minmax(0,1fr)_auto] sm:px-5">
      <div className="min-w-0 space-y-2">
        <Link
          href={`/community/${item.id}`}
          className="break-words font-display text-lg font-bold leading-tight underline-offset-4 after:absolute after:inset-0 hover:underline"
        >
          {item.title}
        </Link>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          {(item.problem_title || item.problem_id) && (
            <span className="break-all">{item.problem_title || item.problem_id}</span>
          )}
          {item.tags.map((tag) => (
            <span key={tag} className="chip bg-band font-mono">
              {tag}
            </span>
          ))}
        </div>
        <AuthorLine author={item.author} />
      </div>
      <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums sm:justify-end">
        {item.has_trace && (
          <span className="chip gap-1 bg-band">
            <ListTree className="size-3.5" aria-hidden="true" />
            Trace
          </span>
        )}
        {item.accepted && (
          <span className="chip gap-1 bg-band">
            <Check className="size-3.5" aria-hidden="true" />
            Answered
          </span>
        )}
        <span className="inline-flex items-center gap-1">
          <ArrowUp className="size-3.5" aria-hidden="true" />
          {item.score}
          <span className="sr-only"> votes</span>
        </span>
        <Link
          href={`/community/${item.id}#comments`}
          scroll={false}
          className="relative z-10 inline-flex min-h-8 min-w-9 cursor-pointer items-center justify-center gap-1 rounded-md border border-ink/20 px-2 transition-colors hover:border-accent/40 hover:bg-accent/15 focus-visible:bg-accent/15 focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
        >
          <MessageSquare className="size-3.5" aria-hidden="true" />
          {item.comment_count}
          <span className="sr-only">{item.comment_count === 1 ? " comment" : " comments"}</span>
        </Link>
      </div>
    </li>
  );
}
