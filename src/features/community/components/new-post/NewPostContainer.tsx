"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { PostForm } from "@/features/community/components/new-post/PostForm";
import { Button } from "@/shared/components/ui/button";
import { useSession } from "@/shared/hooks/use-session";
import { COMMUNITY_DRAFT_KEY, signInLink, type ShareDraft } from "@/shared/lib/community-share";

function readDraft() {
  const raw = sessionStorage.getItem(COMMUNITY_DRAFT_KEY);
  if (!raw) throw new Error("Missing draft.");
  const draft = JSON.parse(raw) as ShareDraft | null;
  if (
    !draft ||
    typeof draft.code !== "string" ||
    typeof draft.problemTitle !== "string" ||
    (draft.problemId !== null && typeof draft.problemId !== "string") ||
    (draft.trace !== undefined && !Array.isArray(draft.trace?.steps)) ||
    (draft.traceNotice !== undefined && typeof draft.traceNotice !== "string")
  ) {
    throw new Error("Invalid draft.");
  }
  return draft;
}

export function NewPostContainer({ shared }: { shared: boolean }) {
  const { status } = useSession();
  const [loaded, setLoaded] = useState<{ draft?: ShareDraft; error?: string }>();
  useEffect(() => {
    if (!shared) return;
    try {
      setLoaded({ draft: readDraft() });
    } catch {
      setLoaded({
        error: "The shared draft could not be loaded. You can still write a question below.",
      });
    }
  }, [shared]);
  const draft = shared ? loaded?.draft : undefined;

  return (
    <main className="mx-auto w-full max-w-3xl space-y-5 px-4 py-7 sm:px-6 sm:py-10">
      <Button
        asChild
        size="lg"
        className="h-11 border-[1.5px] border-ink px-5 font-semibold shadow-hard-sm transition-all hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-offset-2 active:translate-x-0.5 active:translate-y-0.5 active:shadow-none motion-reduce:transform-none motion-reduce:transition-none lg:h-9"
      >
        <Link href="/community">
          <ArrowLeft aria-hidden="true" />
          Back to Community
        </Link>
      </Button>
      <h1 className="font-display text-3xl font-bold tracking-tight">Ask a question</h1>
      {status === "loading" && <p role="status">Checking your session…</p>}
      {status === "anonymous" && (
        <div className="panel-raised space-y-3 p-5">
          <p className="text-sm">Sign in to post a question.</p>
          <Button asChild>
            <Link href={signInLink(shared ? "/community/new?shared=1" : "/community/new")}>
              Sign in
            </Link>
          </Button>
        </div>
      )}
      {status === "authenticated" && shared && !loaded && (
        <p role="status">Loading shared draft…</p>
      )}
      {status === "authenticated" && shared && loaded?.error && (
        <p role="alert" className="text-sm">
          {loaded.error}
        </p>
      )}
      {status === "authenticated" && (!shared || loaded) && (
        <PostForm key={draft ? "shared" : "blank"} draft={draft} />
      )}
    </main>
  );
}
