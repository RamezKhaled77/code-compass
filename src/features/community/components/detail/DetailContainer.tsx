"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useEffect, useRef, useState } from "react";

import { communityApi } from "@/features/community/api";
import { CommentsSection } from "@/features/community/components/detail/CommentsSection";
import { PostArticle } from "@/features/community/components/detail/PostArticle";
import type { CommunityDetail } from "@/features/community/types";
import { ApiError } from "@/services/api";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { useSession } from "@/shared/hooks/use-session";
import { signInLink } from "@/shared/lib/community-share";

interface Result {
  scope: string;
  revision: number;
  detail?: CommunityDetail;
  failure?: string;
}

type FeedbackTarget = "post" | "comments";

export function DetailContainer({ postId }: { postId: string }) {
  const router = useRouter();
  const { status, user } = useSession();
  const scope = JSON.stringify([postId, status, user?.id]);
  const returnPath = `/community/${encodeURIComponent(postId)}`;
  const [result, setResult] = useState<Result>();
  const [revision, setRevision] = useState(0);
  const [working, setWorking] = useState(false);
  const [feedback, setFeedback] = useState<{
    scope: string;
    text: string;
    error: boolean;
    target: FeedbackTarget;
  }>();
  const workingRef = useRef(false);
  const currentResult = result?.scope === scope ? result : undefined;
  const refreshing = currentResult?.revision !== revision;

  useEffect(() => {
    if (status === "loading") return;
    const controller = new AbortController();
    void communityApi
      .detail(postId, controller.signal)
      .then((detail) => {
        if (!controller.signal.aborted) setResult({ scope, revision, detail });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setResult({
            scope,
            revision,
            failure: error instanceof ApiError ? error.message : "Could not load the discussion.",
          });
        }
      });
    return () => controller.abort();
  }, [postId, revision, scope, status]);

  function signIn() {
    router.push(signInLink(returnPath));
  }

  async function act(
    run: () => Promise<unknown>,
    success: string,
    target: FeedbackTarget = "post",
  ) {
    if (status !== "authenticated") {
      signIn();
      return false;
    }
    if (workingRef.current || refreshing) return false;
    workingRef.current = true;
    setWorking(true);
    setFeedback(undefined);
    try {
      await run();
      setFeedback({ scope, text: success, error: false, target });
      setRevision((value) => value + 1);
      return true;
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        signIn();
      } else {
        setFeedback({
          scope,
          text: error instanceof ApiError ? error.message : "The action could not be completed.",
          error: true,
          target,
        });
        if (error instanceof ApiError && error.status === 404) {
          setRevision((value) => value + 1);
        }
      }
      return false;
    } finally {
      workingRef.current = false;
      setWorking(false);
    }
  }

  const detail = currentResult?.detail;
  const currentFeedback = feedback?.scope === scope ? feedback : undefined;
  const feedbackMessage = currentFeedback && (
    <p
      role={currentFeedback.error ? "alert" : "status"}
      className={currentFeedback.error ? "text-sm text-destructive" : "text-sm"}
    >
      {currentFeedback.text}
    </p>
  );

  return (
    <main className="mx-auto w-full max-w-[68rem] space-y-6 px-4 py-6 sm:px-8 sm:py-9">
      <Link
        href="/community"
        className="inline-flex items-center gap-2 rounded-sm text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Community
      </Link>
      {(currentFeedback?.target === "post" || !detail) && feedbackMessage}
      {!currentResult && (
        <div className="panel-raised space-y-4 p-6" role="status" aria-label="Loading discussion">
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="h-24 w-full" />
        </div>
      )}
      {currentResult?.failure && (
        <div className="panel-raised space-y-3 p-5">
          <p role="alert">{currentResult.failure}</p>
          <Button
            variant="outline"
            disabled={refreshing}
            onClick={() => setRevision((value) => value + 1)}
          >
            Try again
          </Button>
        </div>
      )}
      {detail && (
        <Fragment key={scope}>
          <PostArticle detail={detail} disabled={working || refreshing} act={act} />
          <CommentsSection
            detail={detail}
            disabled={working || refreshing}
            act={(run, success) => act(run, success, "comments")}
            postId={postId}
            feedback={currentFeedback?.target === "comments" ? feedbackMessage : null}
          />
        </Fragment>
      )}
    </main>
  );
}
