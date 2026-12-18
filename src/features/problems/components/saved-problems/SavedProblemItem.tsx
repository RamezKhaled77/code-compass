import { Trash2 } from "lucide-react";

import type { Problem } from "@/shared/types/cp";
import { cn } from "@/shared/utils";

export function SavedProblemItem({
  problem,
  selected,
  onDelete,
  onSelect,
}: {
  problem: Problem;
  selected: boolean;
  onDelete: (id: string) => void;
  onSelect: (problem: Problem) => void;
}) {
  return (
    <li className="flex min-w-0 items-center border-b last:border-b-0">
      <button
        type="button"
        onClick={() => onSelect(problem)}
        className={cn(
          "min-h-11 min-w-0 flex-1 cursor-pointer truncate px-3 py-2 text-left text-xs lg:min-h-0",
          selected && "bg-primary/12 font-semibold",
        )}
      >
        {problem.title}
        <span className="ml-1 text-[10px] text-muted-foreground">· {problem.difficulty}</span>
      </button>
      <button
        type="button"
        aria-label={`Delete ${problem.title}`}
        onClick={() => onDelete(problem.id)}
        className="grid size-11 shrink-0 cursor-pointer place-items-center text-muted-foreground hover:text-destructive lg:size-8"
      >
        <Trash2 className="size-3.5" />
      </button>
    </li>
  );
}
