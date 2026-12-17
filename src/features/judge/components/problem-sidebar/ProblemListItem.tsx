import { ActiveProblemBackground } from "@/features/judge/components/problem-sidebar/ActiveProblemBackground";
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
    <li className="mx-2 my-1.5">
      <button
        type="button"
        onClick={() => onSelect(problem)}
        className={cn(
          "group relative isolate flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-left text-xs transition-[background-color,border-color,color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 lg:min-h-0",
          selected
            ? "border-primary/50 font-semibold"
            : "border-border/20 bg-paper hover:border-primary/50 hover:bg-primary/5 hover:text-primary",
        )}
      >
        {selected && <ActiveProblemBackground />}
        <span className="truncate transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transform-none">
          {problem.title}
        </span>
        {isCustomProblem(problem.id) && (
          <span className="chip ml-auto shrink-0 bg-band text-[9px]">mine</span>
        )}
      </button>
    </li>
  );
}
