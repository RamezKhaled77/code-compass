import { LogIn, MessageSquare, PenLine } from "lucide-react";
import Link from "next/link";
import { useEffect, type ReactNode } from "react";

import type { CommunityDetail } from "@/features/community/types";
import { CommentComposer } from "@/features/community/components/detail/CommentComposer";
import { CommentRow } from "@/features/community/components/detail/CommentRow";
import type { RunAction } from "@/features/community/components/detail/types";
import { Button } from "@/shared/components/ui/button";
import { signInLink } from "@/shared/lib/community-share";

export function CommentsSection({
  detail,
  disabled,
  act,
  postId,
  feedback,
}: {
  detail: CommunityDetail;
  disabled: boolean;
  act: RunAction;
  postId: string;
  feedback: ReactNode;
}) {
  const { comments, post, viewer } = detail;
  useEffect(() => {
    const hash = window.location.hash;
    if (hash !== "#comments" && !/^#comment-\d+$/.test(hash)) return;
    const target = document.getElementById(hash.slice(1));
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "start" });
  }, [postId]);

  return (
    <section aria-labelledby="comments" className="panel-raised min-w-0">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-t-[inherit] border-b bg-band px-4 py-3 sm:px-6 sm:py-4">
        <h2
          id="comments"
          tabIndex={-1}
          className="flex scroll-mt-20 items-center gap-2 rounded-sm font-display text-xl font-bold focus-visible:ring-2 focus-visible:ring-ring"
        >
          <MessageSquare className="size-5" aria-hidden="true" />
          Comments
          <span className="chip bg-paper font-mono text-xs tabular-nums">{comments.length}</span>
        </h2>
        {!post.hidden && (
          <Button asChild variant="outline" className="border-ink/25 bg-paper">
            {viewer.authenticated ? (
              <a href="#comment-body">
                <PenLine aria-hidden="true" /> Write a comment
              </a>
            ) : (
              <Link href={signInLink(`/community/${encodeURIComponent(postId)}#comment-body`)}>
                <LogIn aria-hidden="true" /> Sign in to comment
              </Link>
            )}
          </Button>
        )}
      </header>
      {comments.length === 0 ? (
        <div className="space-y-1 px-4 py-6 sm:px-6">
          <p className="font-display text-sm font-bold">No comments yet</p>
          {!post.hidden && (
            <p className="text-sm text-muted-foreground">
              Share what you found or ask a follow-up question.
            </p>
          )}
        </div>
      ) : (
        <ul className="divide-y divide-ink/15">
          {comments.map((comment) => (
            <CommentRow
              key={comment.id}
              comment={comment}
              postId={postId}
              threadVisible={!post.hidden}
              canAccept={viewer.is_author && !post.hidden}
              authenticated={viewer.authenticated}
              disabled={disabled}
              act={act}
            />
          ))}
        </ul>
      )}
      {feedback && <div className="border-t px-4 py-3 sm:px-6">{feedback}</div>}
      {!post.hidden && viewer.authenticated && (
        <CommentComposer postId={postId} disabled={disabled} act={act} />
      )}
    </section>
  );
}
