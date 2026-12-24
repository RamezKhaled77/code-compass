"use client";

import { ArrowRight, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";

import { CopyRecoveryCodeButton } from "@/features/auth/components/recovery-code/CopyRecoveryCodeButton";
import { RecoveryCodeDisplay } from "@/features/auth/components/recovery-code/RecoveryCodeDisplay";
import { AUTH_COPY } from "@/features/auth/constants";
import { getSafeNextPath } from "@/features/auth/utils";
import { Button } from "@/shared/components/ui/button";
import { useSession } from "@/shared/hooks/use-session";

export function RecoveryCodePanel({ code }: { code: string }) {
  const router = useRouter();
  const { refresh } = useSession();
  const [continuing, setContinuing] = useState(false);
  const headingId = useId();

  const continueHome = async () => {
    setContinuing(true);
    await refresh();
    router.push(getSafeNextPath());
  };

  return (
    <section aria-labelledby={headingId} aria-live="polite" className="space-y-5">
      <div>
        <h2 id={headingId} className="font-display text-xl font-bold">
          {AUTH_COPY.recovery.title}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {AUTH_COPY.recovery.description}
        </p>
      </div>
      <RecoveryCodeDisplay code={code} />
      <CopyRecoveryCodeButton code={code} />
      <Button
        type="button"
        size="lg"
        disabled={continuing}
        onClick={() => {
          void continueHome();
        }}
        className="h-11 w-full border-[1.5px] border-ink px-5 font-semibold shadow-hard-sm transition-all hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-offset-2 active:translate-x-0.5 active:translate-y-0.5 active:shadow-none lg:h-9"
      >
        {continuing ? (
          <Loader2 aria-hidden="true" className="animate-spin" />
        ) : (
          <ArrowRight aria-hidden="true" />
        )}
        {continuing ? AUTH_COPY.recovery.continuingLabel : AUTH_COPY.recovery.continueLabel}
      </Button>
    </section>
  );
}
