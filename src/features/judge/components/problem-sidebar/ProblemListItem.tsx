import { isCustomProblem } from "@/shared/lib/custom-problems";
import type { Problem } from "@/shared/types/cp";
import { cn } from "@/shared/utils";

export function ProblemListItem({
  problem,
  selected,
  onSelect,
}: {
  problem: Problem;
  selected: boolean;
  onSelect: (problem: Problem) => void;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={() => onSelect(problem)}
        className={cn(
          "flex w-full items-center gap-2 border-b px-3 py-2 text-left text-xs last:border-b-0",
          selected ? "bg-primary/12 font-semibold" : "bg-paper",
        )}
      >
        <span className="truncate">{problem.title}</span>
        {isCustomProblem(problem.id) && (
          <span className="chip ml-auto shrink-0 bg-band text-[9px]">mine</span>
        )}
      </button>
    </li>
  );
}
