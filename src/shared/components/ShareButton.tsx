"use client";

import { Share2 } from "lucide-react";
import { useRouter } from "next/navigation";

import { Button } from "@/shared/components/ui/button";
import { showError } from "@/shared/lib/notifications";
import { COMMUNITY_DRAFT_KEY, type ShareDraft } from "@/shared/lib/community-share";
import { useSession } from "@/shared/hooks/use-session";
import { signInLink } from "@/shared/lib/community-share";

export function ShareButton({ prepare }: { prepare: () => ShareDraft }) {
  const router = useRouter();
  const { status } = useSession();

  function share() {
    try {
      sessionStorage.setItem(COMMUNITY_DRAFT_KEY, JSON.stringify(prepare()));
    } catch {
      showError(
        "Could not prepare the community draft",
        "Allow session storage in this tab and try again.",
      );
      return;
    }
    const next = "/community/new?shared=1";
    router.push(status === "anonymous" ? signInLink(next) : next);
  }

  return (
    <Button size="sm" variant="outline" onClick={share}>
      <Share2 aria-hidden="true" />
      Share to community
    </Button>
  );
}
