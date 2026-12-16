"use client";

import { useMemo, useState } from "react";

import { ProblemLevelGroup } from "@/features/judge/components/problem-sidebar/ProblemLevelGroup";
import { ProblemListItem } from "@/features/judge/components/problem-sidebar/ProblemListItem";
import { DEFAULT_OPEN_LEVELS, LEVELS, PLAYGROUND } from "@/features/judge/constants";
import type { Problem } from "@/shared/types/cp";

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

  return (
    <div id="ready-problems" className="panel-raised overflow-hidden">
      <div className="flex items-center gap-2 border-b bg-band px-3 py-2 font-display text-xs font-bold">
        Problems
        <kbd className="chip ml-auto bg-paper font-mono text-[9px] font-normal">J / K</kbd>
      </div>
      <ul>
        <ProblemListItem
          problem={PLAYGROUND}
          selected={PLAYGROUND.id === problemId}
          onSelect={onProblemSelect}
        />
      </ul>
      {grouped.map(({ level, items }) => (
        <ProblemLevelGroup
          key={level}
          level={level}
          items={items}
          open={openLevels[level] ?? true}
          problemId={problemId}
          onProblemSelect={onProblemSelect}
          onToggle={() => setOpenLevels((previous) => ({ ...previous, [level]: !previous[level] }))}
        />
      ))}
    </div>
  );
}
