import { VERDICT_LABEL, type Verdict } from "@/shared/types/cp";
import { cn } from "@/shared/utils";

const TONE: Record<Verdict, string> = {
  AC: "bg-ok text-ok-foreground",
  WA: "bg-primary text-primary-foreground",
  TLE: "bg-warn text-warn-foreground",
  RE: "bg-info text-info-foreground",
  CE: "bg-ink text-paper",
};

export function VerdictBadge({
  verdict,
  full = false,
  className,
}: {
  verdict: Verdict;
  full?: boolean;
  className?: string;
}) {
  return (
    <span className={cn("chip font-mono", TONE[verdict], className)}>
      {full ? `${verdict} · ${VERDICT_LABEL[verdict]}` : verdict}
    </span>
  );
}
