import { Check, Cpu, MessageSquare } from "lucide-react";

import { AuthorLine } from "@/features/community/components/AuthorLine";
import { CommunityMarkdown } from "@/features/community/components/CommunityMarkdown";
import { ThreadActions } from "@/features/community/components/detail/ThreadActions";
import type { RunAction } from "@/features/community/components/detail/types";
import type { CommunityDetail } from "@/features/community/types";
import { TracePlayerContainer } from "@/features/judge";
import { Button } from "@/shared/components/ui/button";

export function PostArticle({
  detail,
  disabled,
  act,
}: {
  detail: CommunityDetail;
  disabled: boolean;
  act: RunAction;
}) {
  const { comments, post, viewer } = detail;
  const problem = post.problem_title ?? post.problem_id;

  return (
    <article className="min-w-0 space-y-5">
      <div className="panel-raised min-w-0 space-y-5 p-4 sm:p-7">
        <header className="space-y-3">
          {problem && <p className="text-sm font-medium text-muted-foreground">{problem}</p>}
          <h1 className="break-words font-display text-3xl leading-tight font-bold tracking-tight sm:text-4xl">
            {post.title}
          </h1>
          <AuthorLine author={post.author} />
          <Button asChild variant="outline" className="border-ink/25 bg-paper">
            <a href="#comments">
              <MessageSquare aria-hidden="true" />
              {comments.length === 0
                ? "Comments"
                : `${comments.length} ${comments.length === 1 ? "comment" : "comments"}`}
            </a>
          </Button>
          {(post.tags.length > 0 || post.accepted_comment_id !== null) && (
            <div className="flex flex-wrap items-center gap-2">
              {post.tags.map((tag) => (
                <span key={tag} className="chip bg-band font-mono text-xs">
                  {tag}
                </span>
              ))}
              {post.accepted_comment_id !== null && (
                <span className="inline-flex items-center gap-1 text-xs font-medium">
                  <Check className="size-3.5" aria-hidden="true" /> Answer accepted
                </span>
              )}
            </div>
          )}
        </header>
        {post.hidden && (
          <aside className="space-y-1 rounded-md border border-ink/25 bg-band p-3 text-sm">
            <p className="font-semibold">
              {post.status === "deleted" ? "Deleted post" : "Hidden post"}
            </p>
            {post.hidden_reason && <p>{post.hidden_reason}</p>}
          </aside>
        )}
        <div className="max-w-[70ch] min-w-0 break-words">
          <CommunityMarkdown body={post.body_md} />
        </div>
        {post.code && (
          <details className="min-w-0 rounded-md border bg-band">
            <summary className="cursor-pointer rounded-md px-3 py-2 text-sm font-semibold focus-visible:ring-2 focus-visible:ring-ring">
              Attached code
            </summary>
            <pre className="max-h-96 overflow-auto border-t p-3 text-sm" tabIndex={0}>
              <code>{post.code}</code>
            </pre>
          </details>
        )}
        <ThreadActions
          key={`${post.id}:${viewer.authenticated}:${viewer.is_author}`}
          target="posts"
          id={post.id}
          score={post.score}
          voted={viewer.has_voted}
          author={viewer.is_author}
          visible={!post.hidden}
          deletable={post.status !== "deleted"}
          authenticated={viewer.authenticated}
          disabled={disabled}
          act={act}
        />
      </div>
      {post.trace_json && (
        <section className="min-w-0 space-y-2" aria-label="Shared execution trace">
          <p className="flex items-start gap-2 text-sm font-medium text-muted-foreground">
            <Cpu className="size-4 shrink-0" aria-hidden="true" />
            Shared snapshot — not re-executed, not verified
          </p>
          <TracePlayerContainer
            key={post.id}
            trace={post.trace_json}
            source={post.trace_json.source ?? ""}
            problemTitle={problem ?? undefined}
          />
        </section>
      )}
    </article>
  );
}
