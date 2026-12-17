"use client";

import { ChevronDown } from "lucide-react";
import { AnimatePresence, useReducedMotion } from "motion/react";
import { useMemo, useState } from "react";

import { ProblemLevelGroup } from "@/features/judge/components/problem-sidebar/ProblemLevelGroup";
import { ProblemListItem } from "@/features/judge/components/problem-sidebar/ProblemListItem";
import { DEFAULT_OPEN_LEVELS, LEVELS, PLAYGROUND } from "@/features/judge/constants";
import Motion from "@/shared/components/animation/Motion";
import {
  collapsibleContentVariants,
  reducedCollapsibleContentVariants,
} from "@/shared/components/animation/variants";
import { useIsMobile } from "@/shared/hooks/use-mobile";
import type { Problem } from "@/shared/types/cp";
import { cn } from "@/shared/utils";

export function ProblemList({
  problems,
  problemId,
  onProblemSelect,
}: {
  problems: Problem[];
  problemId: string;
  onProblemSelect: (problem: Problem) => void;
}) {
  const [openLevels, setOpenLevels] = useState<Record<string, boolean>>(DEFAULT_OPEN_LEVELS);
  const [mobileOpen, setMobileOpen] = useState(false);
  const isMobile = useIsMobile();
  const shouldReduceMotion = useReducedMotion();
  const grouped = useMemo(
    () =>
      LEVELS.map((level) => ({
        level,
        items: problems.filter(
          (problem) => problem.difficulty.toLowerCase() === level.toLowerCase(),
        ),
      })).filter((group) => group.items.length > 0),
    [problems],
  );

  const selectProblem = (problem: Problem) => {
    onProblemSelect(problem);
  };

  return (
    <div id="ready-problems" className="panel-raised overflow-hidden">
      <div className="border-b bg-band font-display text-xs font-bold">
        <button
          type="button"
          onClick={() => setMobileOpen((current) => !current)}
          aria-expanded={mobileOpen}
          aria-controls="problem-list-items"
          className="flex min-h-11 w-full cursor-pointer items-center gap-2 px-3 text-left md:hidden"
        >
          <ChevronDown
            className={cn(
              "size-4 transition-transform motion-reduce:transition-none",
              mobileOpen && "rotate-180",
            )}
          />
          Problems
          <span className="chip ml-auto bg-paper text-[9px] font-normal">
            {problems.length + 1}
          </span>
        </button>
        <div className="hidden min-h-10 items-center gap-2 px-3 py-2 md:flex">
          Problems
          <kbd className="chip ml-auto bg-paper font-mono text-[9px] font-normal">J / K</kbd>
        </div>
      </div>
      <AnimatePresence initial={false}>
        {(!isMobile || mobileOpen) && (
          <Motion
            id="problem-list-items"
            variants={
              shouldReduceMotion ? reducedCollapsibleContentVariants : collapsibleContentVariants
            }
            initial="hidden"
            animate="visible"
            exit="exit"
            className="overflow-hidden"
          >
            <ul>
              <ProblemListItem
                problem={PLAYGROUND}
                selected={PLAYGROUND.id === problemId}
                onSelect={selectProblem}
              />
            </ul>
            {grouped.map(({ level, items }) => (
              <ProblemLevelGroup
                key={level}
                level={level}
                items={items}
                open={openLevels[level] ?? true}
                problemId={problemId}
                onProblemSelect={selectProblem}
                onToggle={() =>
                  setOpenLevels((previous) => ({ ...previous, [level]: !previous[level] }))
                }
              />
            ))}
          </Motion>
        )}
      </AnimatePresence>
    </div>
  );
}
