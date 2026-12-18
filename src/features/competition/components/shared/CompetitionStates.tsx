import { AlertTriangle, RotateCcw } from "lucide-react";

import { COMPETITION_COPY } from "@/features/competition/constants";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";

export function CompetitionLoading({ label = "Loading competition" }: { label?: string }) {
  return (
    <div className="space-y-4" role="status" aria-label={label}>
      <Skeleton className="h-28 border border-ink/10 bg-paper" />
      <div className="grid gap-4 md:grid-cols-3">
        {[0, 1, 2].map((index) => (
          <Skeleton key={index} className="h-60 border border-ink/10 bg-paper" />
        ))}
      </div>
      <span className="sr-only">{label}</span>
    </div>
  );
}

export function CompetitionError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="panel-raised space-y-3 p-5" role="alert">
      <div className="flex items-center gap-2 text-primary">
        <AlertTriangle aria-hidden="true" />
        <h2 className="font-display text-lg font-bold">{COMPETITION_COPY.backendErrorTitle}</h2>
      </div>
      <p className="text-sm text-muted-foreground">{message}</p>
      <p className="text-sm text-muted-foreground">{COMPETITION_COPY.backendErrorBody}</p>
      <Button size="sm" onClick={onRetry} className="gap-1.5">
        <RotateCcw aria-hidden="true" /> Try again
      </Button>
    </div>
  );
}
