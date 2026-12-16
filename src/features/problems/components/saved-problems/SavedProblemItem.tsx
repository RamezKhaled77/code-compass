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
    <li className="flex items-center border-b last:border-b-0">
      <button
        type="button"
        onClick={() => onSelect(problem)}
        className={cn(
          "flex-1 truncate px-3 py-2 text-left text-xs",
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
        className="px-2 py-2 text-muted-foreground hover:text-destructive"
      >
        <Trash2 className="size-3.5" />
      </button>
    </li>
  );
}
