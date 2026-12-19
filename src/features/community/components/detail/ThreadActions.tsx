import { ArrowUp, Flag, Trash2 } from "lucide-react";
import { useId, useState } from "react";

import { communityApi } from "@/features/community/api";
import type { RunAction } from "@/features/community/components/detail/types";
import { Button } from "@/shared/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";

const REPORT_REASONS = [
  ["spam", "Spam"],
  ["abuse", "Abuse"],
  ["off_topic", "Off topic"],
  ["other", "Other"],
] as const;

type ReportReason = (typeof REPORT_REASONS)[number][0];

export function ThreadActions({
  target,
  id,
  score,
  voted,
  author,
  visible,
  deletable,
  authenticated,
  disabled,
  act,
}: {
  target: "posts" | "comments";
  id: number;
  score: number;
  voted: boolean;
  author: boolean;
  visible: boolean;
  deletable: boolean;
  authenticated: boolean;
  disabled: boolean;
  act: RunAction;
}) {
  const reasonId = useId();
  const [mode, setMode] = useState<"report" | "delete">();
  const [reason, setReason] = useState<ReportReason>("spam");
  const noun = target === "posts" ? "post" : "comment";

  return (
    <div className="flex flex-wrap items-center gap-2">
      {visible && !author ? (
        <Button
          variant={voted ? "default" : "outline"}
          size="sm"
          aria-label={voted ? `Remove upvote from ${noun}` : `Upvote ${noun}`}
          aria-pressed={voted}
          disabled={disabled}
          onClick={() =>
            void act(
              () => communityApi.vote(target, id),
              voted ? "Upvote removed." : "Upvote added.",
            )
          }
        >
          <ArrowUp aria-hidden="true" /> <span className="tabular-nums">{score}</span>
        </Button>
      ) : (
        <span className="text-xs text-muted-foreground tabular-nums">
          {score} {score === 1 ? "upvote" : "upvotes"}
        </span>
      )}
      {visible && !author && (
        <Button
          size="sm"
          variant="ghost"
          disabled={disabled}
          aria-expanded={mode === "report"}
          onClick={() => {
            if (!authenticated) {
              void act(() => communityApi.report(target, id, reason), "Report submitted.");
              return;
            }
            setMode(mode === "report" ? undefined : "report");
          }}
        >
          <Flag aria-hidden="true" /> Report
        </Button>
      )}
      {author && deletable && (
        <Button
          size="sm"
          variant="ghost"
          disabled={disabled}
          aria-expanded={mode === "delete"}
          onClick={() => setMode(mode === "delete" ? undefined : "delete")}
        >
          <Trash2 aria-hidden="true" /> Delete
        </Button>
      )}
      {mode === "report" && visible && authenticated && !author && (
        <form
          className="flex w-full flex-wrap items-end gap-2 rounded-md border bg-band p-3"
          onSubmit={async (event) => {
            event.preventDefault();
            if (await act(() => communityApi.report(target, id, reason), "Report submitted.")) {
              setMode(undefined);
            }
          }}
        >
          <div className="grid gap-1 text-sm">
            <label htmlFor={reasonId}>Report reason</label>
            <Select
              value={reason}
              onValueChange={(value) => setReason(value as ReportReason)}
              disabled={disabled}
            >
              <SelectTrigger id={reasonId} className="border-ink bg-paper shadow-none">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {REPORT_REASONS.map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button type="submit" size="sm" disabled={disabled}>
            Send report
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setMode(undefined)}>
            Cancel
          </Button>
        </form>
      )}
      {mode === "delete" && author && deletable && (
        <div className="flex w-full flex-wrap items-center gap-2 rounded-md border bg-band p-3">
          <p className="text-sm">Delete this {noun} from the public discussion?</p>
          <Button
            size="sm"
            variant="destructive"
            disabled={disabled}
            onClick={async () => {
              if (await act(() => communityApi.remove(target, id), `The ${noun} was deleted.`)) {
                setMode(undefined);
              }
            }}
          >
            Delete {noun}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setMode(undefined)}>
            Cancel
          </Button>
        </div>
      )}
    </div>
  );
}
