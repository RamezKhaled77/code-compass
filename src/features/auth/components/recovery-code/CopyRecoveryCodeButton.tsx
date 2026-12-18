"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";

import { AUTH_COPY } from "@/features/auth/constants";
import { Button } from "@/shared/components/ui/button";

type CopyStatus = "idle" | "copied" | "unavailable";

export function CopyRecoveryCodeButton({ code }: { code: string }) {
  const [copyStatus, setCopyStatus] = useState<CopyStatus>("idle");

  const copyCode = async () => {
    if (!navigator.clipboard?.writeText) {
      setCopyStatus("unavailable");
      return;
    }

    try {
      await navigator.clipboard.writeText(code);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("unavailable");
    }
  };

  return (
    <div>
      <Button
        type="button"
        variant="outline"
        onClick={() => {
          void copyCode();
        }}
        className="h-11 w-full border-[1.5px] border-ink bg-paper font-semibold shadow-none hover:bg-band hover:text-foreground focus-visible:ring-2 focus-visible:ring-offset-2 lg:h-9"
      >
        {copyStatus === "copied" ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
        <span aria-live="polite">
          {copyStatus === "copied" ? AUTH_COPY.recovery.copiedLabel : AUTH_COPY.recovery.copyLabel}
        </span>
      </Button>
      {copyStatus === "unavailable" ? (
        <p role="status" className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {AUTH_COPY.recovery.copyUnavailable}
        </p>
      ) : null}
    </div>
  );
}
