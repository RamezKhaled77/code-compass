import { LogIn, UserPlus } from "lucide-react";
import Link from "next/link";

import { COMPETITION_COPY } from "@/features/competition/constants";
import { Button } from "@/shared/components/ui/button";

export function SignInBanner({ nextPath = "/competition" }: { nextPath?: string }) {
  const next = encodeURIComponent(nextPath);

  return (
    <section className="panel-raised flex flex-col items-start gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
      <div>
        <h2 className="font-display text-lg font-bold">{COMPETITION_COPY.signInTitle}</h2>
        <p className="mt-1 max-w-xl text-sm text-muted-foreground">{COMPETITION_COPY.signInBody}</p>
      </div>
      <div className="flex shrink-0 flex-wrap gap-2">
        <Button asChild size="sm" className="gap-1.5">
          <Link href={`/login?next=${next}`}>
            <LogIn aria-hidden="true" /> Sign in
          </Link>
        </Button>
        <Button asChild size="sm" variant="outline" className="gap-1.5">
          <Link href={`/register?next=${next}`}>
            <UserPlus aria-hidden="true" /> Create account
          </Link>
        </Button>
      </div>
    </section>
  );
}
