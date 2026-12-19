import { Check } from "lucide-react";

import { communityApi } from "@/features/community/api";
import { AuthorLine } from "@/features/community/components/AuthorLine";
import { CommunityMarkdown } from "@/features/community/components/CommunityMarkdown";
import { ThreadActions } from "@/features/community/components/detail/ThreadActions";
import type { Comment, RunAction } from "@/features/community/components/detail/types";
import { Button } from "@/shared/components/ui/button";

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
  return (
    <li className="min-w-0 space-y-3 py-4">
      <div className="flex flex-wrap items-center gap-3">
        <AuthorLine author={comment.author} />
        {comment.accepted && (
          <span className="inline-flex items-center gap-1 rounded-md border bg-band px-2 py-1 text-xs font-semibold">
            <Check className="size-3.5" aria-hidden="true" /> Accepted answer
          </span>
        )}
      </div>
      {comment.hidden && (
        <p className="text-sm font-medium text-muted-foreground">
          {comment.hidden_reason ?? "This comment is hidden."}
        </p>
      )}
      <div className="max-w-[70ch] min-w-0 break-words">
        <CommunityMarkdown body={comment.body_md} />
      </div>
      <div className="flex flex-wrap gap-2">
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
