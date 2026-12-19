import { Check, Link2 } from "lucide-react";
import { useRef } from "react";

import { communityApi } from "@/features/community/api";
import { AuthorLine } from "@/features/community/components/AuthorLine";
import { CommunityMarkdown } from "@/features/community/components/CommunityMarkdown";
import { ThreadActions } from "@/features/community/components/detail/ThreadActions";
import type { Comment, RunAction } from "@/features/community/components/detail/types";
import { Button } from "@/shared/components/ui/button";
import { cn } from "@/shared/utils";

export function CommentRow({
  comment,
  postId,
  threadVisible,
  canAccept,
  authenticated,
  disabled,
  act,
}: {
  comment: Comment;
  postId: string;
  threadVisible: boolean;
  canAccept: boolean;
  authenticated: boolean;
  disabled: boolean;
  act: RunAction;
}) {
  const anchor = useRef<HTMLAnchorElement>(null);
  const commentId = `comment-${comment.id}`;
  const author = comment.accepted
    ? {
        ...comment.author,
        badges: comment.author.badges.filter((badge) => badge.badge_key !== "accepted_answer"),
      }
    : comment.author;

  return (
    <li
      id={commentId}
      tabIndex={-1}
      onClick={(event) => {
        if (event.defaultPrevented || !(event.target instanceof Element)) return;
        const control = event.target.closest(
          "a, button, input, select, textarea, label, summary, [tabindex]",
        );
        if (control !== event.currentTarget || window.getSelection()?.isCollapsed === false) return;
        anchor.current?.click();
      }}
      className={cn(
        "min-w-0 cursor-pointer scroll-mt-20 px-4 py-5 transition-colors duration-200 target:bg-accent/15 hover:bg-accent/10 target:hover:bg-accent/20 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring motion-reduce:transition-none sm:px-6",
        comment.accepted && "bg-band/35",
      )}
    >
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span
          aria-hidden="true"
          className="grid size-8 shrink-0 place-items-center rounded-full border border-ink/20 bg-band font-display text-sm font-bold"
        >
          {Array.from(comment.author.username)[0]?.toUpperCase()}
        </span>
        <AuthorLine author={author} />
        {comment.accepted && (
          <span className="inline-flex items-center gap-1 rounded-md border border-ink/20 bg-paper px-2 py-1 text-xs font-semibold">
            <Check className="size-3.5" aria-hidden="true" /> Accepted answer
          </span>
        )}
        <Button asChild variant="ghost" size="sm" className="ml-auto size-8 p-0">
          <a
            ref={anchor}
            href={`#${commentId}`}
            onClick={(event) => {
              if (
                window.location.hash !== `#${commentId}` ||
                event.ctrlKey ||
                event.metaKey ||
                event.shiftKey ||
                event.altKey
              )
                return;
              event.preventDefault();
              const row = document.getElementById(commentId);
              row?.focus({ preventScroll: true });
              row?.scrollIntoView({ block: "start" });
            }}
            aria-label="Link to this comment"
            title="Link to this comment"
          >
            <Link2 aria-hidden="true" />
          </a>
        </Button>
      </div>
      {comment.hidden && (
        <p className="mb-3 rounded-md border border-ink/20 bg-band px-3 py-2 text-sm font-medium">
          {comment.hidden_reason ?? "This comment is hidden."}
        </p>
      )}
      <div className="max-w-[70ch] min-w-0 break-words">
        <CommunityMarkdown body={comment.body_md} />
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <ThreadActions
          target="comments"
          id={comment.id}
          score={comment.score}
          voted={comment.viewer_has_voted}
          author={comment.is_author}
          visible={threadVisible && !comment.hidden}
          deletable={comment.status !== "deleted"}
          authenticated={authenticated}
          disabled={disabled}
          act={act}
        />
        {canAccept && !comment.hidden && !comment.accepted && (
          <Button
            size="sm"
            variant="outline"
            disabled={disabled}
            onClick={() =>
              void act(() => communityApi.accept(postId, comment.id), "Answer accepted.")
            }
          >
            <Check aria-hidden="true" /> Accept answer
          </Button>
        )}
      </div>
    </li>
  );
}
