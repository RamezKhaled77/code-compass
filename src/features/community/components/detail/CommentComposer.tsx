"use client";

import Link from "next/link";
import { useId, useState } from "react";

import { communityApi } from "@/features/community/api";
import type { RunAction } from "@/features/community/components/detail/types";
import { Button } from "@/shared/components/ui/button";
import { Textarea } from "@/shared/components/ui/textarea";
import { signInLink } from "@/shared/lib/community-share";

const MAX_COMMENT_LENGTH = 3000;

export function CommentComposer({
  postId,
  authenticated,
  disabled,
  act,
}: {
  postId: string;
  authenticated: boolean;
  disabled: boolean;
  act: RunAction;
}) {
  const fieldId = useId();
  const [body, setBody] = useState("");
  const length = Array.from(body).length;

  if (!authenticated) {
    return (
      <Button asChild variant="outline">
        <Link href={signInLink(`/community/${encodeURIComponent(postId)}`)}>
          Sign in to comment
        </Link>
      </Button>
    );
  }

  return (
    <form
      className="space-y-2"
      onSubmit={async (event) => {
        event.preventDefault();
        if (!body.trim() || length > MAX_COMMENT_LENGTH) return;
        if (await act(() => communityApi.comment(postId, body), "Comment posted.")) setBody("");
      }}
    >
      <label htmlFor={fieldId} className="text-sm font-semibold">
        Add a comment
      </label>
      <Textarea
        id={fieldId}
        className="min-h-28 bg-paper"
        value={body}
        onChange={(event) => setBody(event.target.value)}
        aria-describedby={`${fieldId}-length`}
        disabled={disabled}
        required
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p
          id={`${fieldId}-length`}
          className={
            length > MAX_COMMENT_LENGTH
              ? "text-xs text-destructive"
              : "text-xs text-muted-foreground"
          }
        >
          Markdown supported · {length} / {MAX_COMMENT_LENGTH}
        </p>
        <Button type="submit" disabled={disabled || !body.trim() || length > MAX_COMMENT_LENGTH}>
          Post comment
        </Button>
      </div>
    </form>
  );
}
