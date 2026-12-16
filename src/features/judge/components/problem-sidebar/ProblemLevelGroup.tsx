import { ChevronDown } from "lucide-react";

import { ProblemListItem } from "@/features/judge/components/problem-sidebar/ProblemListItem";
import type { Problem } from "@/shared/types/cp";
import { cn } from "@/shared/utils";

export function ProblemLevelGroup({
  level,
  items,
  open,
  problemId,
  onProblemSelect,
  onToggle,
}: {
  level: string;
  items: Problem[];
  open: boolean;
  problemId: string;
  onProblemSelect: (problem: Problem) => void;
  onToggle: () => void;
}) {
  return (
    <div className="border-t">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center gap-2 bg-band px-3 py-1.5 text-left"
      >
        <ChevronDown className={cn("size-3.5 transition-transform", !open && "-rotate-90")} />
        <span className="font-display text-[11px] font-bold uppercase tracking-wide">{level}</span>
        <span className="chip ml-auto bg-paper text-[9px]">{items.length}</span>
      </button>
      {open && (
        <ul className="border-t">
          {items.map((problem) => (
            <ProblemListItem
              key={problem.id}
              problem={problem}
              selected={problem.id === problemId}
              onSelect={onProblemSelect}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
