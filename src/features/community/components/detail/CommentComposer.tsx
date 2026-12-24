"use client";

import { Send } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { communityApi } from "@/features/community/api";
import type { RunAction } from "@/features/community/components/detail/types";
import { Button } from "@/shared/components/ui/button";
import { Textarea } from "@/shared/components/ui/textarea";

const MAX_COMMENT_LENGTH = 3000;

export function CommentComposer({
  postId,
  disabled,
  act,
}: {
  postId: string;
  disabled: boolean;
  act: RunAction;
}) {
  const fieldId = "comment-body";
  const field = useRef<HTMLTextAreaElement>(null);
  const [body, setBody] = useState("");
  const length = Array.from(body).length;

  useEffect(() => {
    if (window.location.hash === "#comment-body") field.current?.focus();
  }, []);

  return (
    <form
      className="space-y-3 rounded-b-[inherit] border-t bg-band/40 px-4 py-4 sm:px-6 sm:py-5"
      onSubmit={async (event) => {
        event.preventDefault();
        if (!body.trim() || length > MAX_COMMENT_LENGTH) return;
        if (await act(() => communityApi.comment(postId, body), "Comment posted.")) setBody("");
      }}
    >
      <label htmlFor={fieldId} className="block font-display text-base font-bold">
        Add a comment
      </label>
      <Textarea
        id={fieldId}
        ref={field}
        className="min-h-28 scroll-mt-24 resize-y bg-paper transition-[border-color,box-shadow] duration-200 ease-out focus:border-ring motion-reduce:transition-none"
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
          Markdown supported ·{" "}
          <span className="tabular-nums">
            {length} / {MAX_COMMENT_LENGTH}
          </span>
        </p>
        <Button type="submit" disabled={disabled || !body.trim() || length > MAX_COMMENT_LENGTH}>
          <Send aria-hidden="true" />
          Post comment
        </Button>
      </div>
    </form>
  );
}
