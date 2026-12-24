import { House, User } from "lucide-react";
import Link from "next/link";

import { AUTH_COPY, AUTH_ROUTES } from "@/features/auth/constants";
import { Button } from "@/shared/components/ui/button";

export function SignedInState({ username }: { username: string }) {
  return (
    <div className="border-y-[1.5px] border-ink py-5">
      <div className="flex items-start gap-3">
        <User aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-primary" />
        <div>
          <h2 className="font-display text-lg font-bold">{AUTH_COPY.signedIn.title}</h2>
          <p className="mt-1 break-words text-sm text-muted-foreground">
            {AUTH_COPY.signedIn.prefix}
            <strong className="font-semibold text-foreground">{username}</strong>
          </p>
        </div>
      </div>
      <Button
        asChild
        className="mt-5 h-11 border-[1.5px] border-ink px-5 font-semibold shadow-hard-sm focus-visible:ring-2 focus-visible:ring-offset-2 lg:h-9"
      >
        <Link href={AUTH_ROUTES.home}>
          <House aria-hidden="true" />
          {AUTH_COPY.signedIn.homeLabel}
        </Link>
      </Button>
    </div>
  );
}
