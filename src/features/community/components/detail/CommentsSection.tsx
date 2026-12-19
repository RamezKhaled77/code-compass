import type { CommunityDetail } from "@/features/community/types";
import { CommentComposer } from "@/features/community/components/detail/CommentComposer";
import { CommentRow } from "@/features/community/components/detail/CommentRow";
import type { RunAction } from "@/features/community/components/detail/types";

export function CommentsSection({
  detail,
  disabled,
  act,
  postId,
}: {
  detail: CommunityDetail;
  disabled: boolean;
  act: RunAction;
  postId: string;
}) {
  const { comments, post, viewer } = detail;

  return (
    <section aria-labelledby="discussion-heading" className="space-y-4">
      <h2
        id="discussion-heading"
        className="flex items-baseline gap-2 font-display text-2xl font-bold"
      >
        Discussion
        <span className="font-mono text-sm font-medium text-muted-foreground tabular-nums">
          {comments.length}
        </span>
      </h2>
      {comments.length === 0 ? (
        <p className="border-y py-4 text-sm text-muted-foreground">
          {post.hidden ? "There are no comments." : "Be the first to respond."}
        </p>
      ) : (
        <ul className="divide-y border-y">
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
      {!post.hidden && (
        <CommentComposer
          postId={postId}
          authenticated={viewer.authenticated}
          disabled={disabled}
          act={act}
        />
      )}
    </section>
  );
}
