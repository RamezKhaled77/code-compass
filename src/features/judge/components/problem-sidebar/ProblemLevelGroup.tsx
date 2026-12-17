"use client";

import { ChevronDown } from "lucide-react";
import { AnimatePresence, useReducedMotion } from "motion/react";

import { ProblemListItem } from "@/features/judge/components/problem-sidebar/ProblemListItem";
import Motion from "@/shared/components/animation/Motion";
import {
  collapsibleContentVariants,
  reducedCollapsibleContentVariants,
} from "@/shared/components/animation/variants";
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
  const shouldReduceMotion = useReducedMotion();
  const contentId = `problem-level-${level.toLowerCase()}`;

  return (
    <div className="border-t">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={contentId}
        className="flex min-h-11 w-full cursor-pointer items-center gap-2 bg-band px-3 py-1.5 text-left transition-colors duration-150 hover:bg-primary/5 lg:min-h-0"
      >
        <ChevronDown
          className={cn(
            "size-3.5 transition-transform motion-reduce:transition-none",
            !open && "-rotate-90",
          )}
        />
        <span className="font-display text-[11px] font-bold uppercase tracking-wide">{level}</span>
        <span className="chip ml-auto bg-paper text-[9px]">{items.length}</span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <Motion
            id={contentId}
            variants={
              shouldReduceMotion ? reducedCollapsibleContentVariants : collapsibleContentVariants
            }
            initial="hidden"
            animate="visible"
            exit="exit"
            className="overflow-hidden"
          >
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
          </Motion>
        )}
      </AnimatePresence>
    </div>
  );
}
