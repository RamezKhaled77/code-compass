"use client";

import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent } from "react";

import { communityApi } from "@/features/community/api";
import { ProblemSelect } from "@/features/community/components/ProblemSelect";
import { CountedField } from "@/features/community/components/new-post/CountedField";
import { BUILTIN_PROBLEMS } from "@/features/judge";
import { ApiError } from "@/services/api";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { COMMUNITY_DRAFT_KEY, signInLink, type ShareDraft } from "@/shared/lib/community-share";

export function PostForm({ draft }: { draft: ShareDraft | undefined }) {
  const router = useRouter();
  const problemInputId = useId();
  const [attach, setAttach] = useState(Boolean(draft?.trace));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const snapshot = draft?.trace;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const fields = new FormData(event.currentTarget);
    const read = (field: string) => String(fields.get(field) ?? "");
    const tags = read("tags")
      .split(",")
      .map((tag) => tag.trim().toLowerCase())
      .filter(Boolean);
    if (
      new Set(tags).size !== tags.length ||
      tags.length > 5 ||
      tags.some((tag) => !/^[a-z0-9-]{1,24}$/.test(tag))
    ) {
      setError("Use up to 5 distinct tags with 1–24 letters, digits, or hyphens each.");
      return;
    }
    const title = read("title").trim();
    const body = read("body");
    const code = read("code");
    if (!title || !body.trim()) {
      setError("Enter a title and describe your question.");
      return;
    }
    if (Array.from(code).length > 20000) {
      setError("Reduce the attached code to 20,000 characters.");
      return;
    }
    const problemId = read("problem");
    const problem = BUILTIN_PROBLEMS.find(({ id }) => id === problemId);
    const trace = attach ? (snapshot ?? null) : null;

    setError("");
    setPending(true);
    try {
      const result = await communityApi.create({
        title,
        body_md: body,
        code: code || null,
        tags,
        problem_id: problem?.id ?? null,
        problem_title:
          problem?.title ?? (problemId === "__snapshot" ? (draft?.problemTitle ?? null) : null),
        trace_json: trace,
        trace_engine: trace ? "backend" : null,
      });
      if (draft) {
        try {
          sessionStorage.removeItem(COMMUNITY_DRAFT_KEY);
        } catch {
          /* Posting already succeeded. */
        }
      }
      router.push(`/community/${result.post.id}`);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        router.push(signInLink(draft ? "/community/new?shared=1" : "/community/new"));
      } else {
        setError(error instanceof Error ? error.message : "Could not post your question.");
      }
      setPending(false);
    }
  }

  const chosen = draft?.problemTitle
    ? {
        id: draft.problemId ?? "__snapshot",
        title: draft.problemTitle,
      }
    : undefined;

  return (
    <form onSubmit={submit} className="panel-raised p-4 sm:p-6">
      <fieldset disabled={pending} className="min-w-0 space-y-5">
        <CountedField name="title" label="Title" limit={150} required />
        <CountedField
          name="body"
          label="Question (Markdown supported)"
          limit={10000}
          required
          rows={7}
          initial={draft?.verdict ? `Verdict: ${draft.verdict}\n\n` : ""}
        />
        <div className="grid gap-1.5 text-sm font-semibold">
          <label htmlFor={problemInputId}>Problem (optional)</label>
          <ProblemSelect
            id={problemInputId}
            emptyLabel="No problem"
            chosen={chosen}
            disabled={pending}
          />
        </div>
        <label className="grid gap-1.5 text-sm font-semibold">
          Tags (optional)
          <Input
            name="tags"
            maxLength={160}
            placeholder="arrays, binary-search"
            aria-describedby="tag-help"
            className="bg-paper transition-[border-color,box-shadow] duration-200 ease-out focus:border-ring motion-reduce:transition-none"
          />
          <span id="tag-help" className="text-xs font-normal text-muted-foreground">
            Up to 5 comma-separated tags, 24 characters each.
          </span>
        </label>
        <CountedField
          name="code"
          label="Code (optional)"
          limit={20000}
          rows={5}
          initial={draft?.code ?? ""}
          mono
        />
        {snapshot && (
          <label className="flex cursor-pointer items-start gap-3 rounded-md border bg-band p-3 text-sm">
            <input
              type="checkbox"
              checked={attach}
              onChange={(event) => setAttach(event.target.checked)}
              className="mt-0.5 size-4 cursor-pointer accent-primary disabled:cursor-not-allowed"
            />
            <span>
              <strong>Attach execution snapshot</strong>
              <br />
              {snapshot.steps.length} steps{snapshot.truncated ? " · truncated" : ""}. Anyone can
              replay it after posting.
            </span>
          </label>
        )}
        {draft?.traceNotice && (
          <p className="rounded-md border bg-band p-3 text-sm">{draft.traceNotice}</p>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Button type="submit">{pending ? "Posting…" : "Publish question"}</Button>
      </fieldset>
    </form>
  );
}
