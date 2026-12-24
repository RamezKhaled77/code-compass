import type { QuestionStatus } from "@/features/competition/types";
import { cn } from "@/shared/utils";

// Ten punched squares: one per question in a level.
export function PunchStrip({
  statuses,
  className,
}: {
  statuses: QuestionStatus[];
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap gap-1", className)} aria-hidden="true">
      {statuses.map((status, index) => (
        <span
          key={index}
          className={cn(
            "size-3.5 border-[1.5px] border-ink transition-colors",
            status === "solved" && "bg-primary",
            status === "attempted" && "bg-ink/35",
            status === "active" && "animate-pulse bg-highlight motion-reduce:animate-none",
            status === "upcoming" && "bg-paper",
          )}
        />
      ))}
    </div>
  );
}
