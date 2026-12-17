import { ActiveProblemBackground } from "@/features/judge/components/problem-sidebar/ActiveProblemBackground";
import { CallStackPanel } from "@/features/judge/components/trace-player/CallStackPanel";
import { DataStructuresPanel } from "@/features/judge/components/trace-player/DataStructuresPanel";
import { VariablesPanel } from "@/features/judge/components/trace-player/VariablesPanel";
import { TRACE_TABS } from "@/features/judge/components/trace-player/constants";
import type { TracePlayerTab } from "@/features/judge/components/trace-player/types";
import type { TraceStep } from "@/shared/types/cp";
import { cn } from "@/shared/utils";

export function TraceStatePanels({
  step,
  previousStep,
  tab,
  onTabChange,
}: {
  step: TraceStep;
  previousStep: TraceStep | undefined;
  tab: TracePlayerTab;
  onTabChange: (tab: TracePlayerTab) => void;
}) {
  return (
    <div className="flex h-[20rem] min-h-0 min-w-0 flex-col sm:h-[28rem]">
      <div className="grid grid-cols-3 gap-1 border-b bg-band px-2 py-1.5">
        {TRACE_TABS.map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => onTabChange(option)}
            className={cn(
              "chip relative isolate min-h-9 min-w-0 cursor-pointer justify-center whitespace-normal px-1.5 text-center text-[11px] leading-tight transition-colors motion-reduce:transition-none sm:text-xs lg:min-h-0",
              tab === option
                ? "text-paper"
                : "bg-paper hover:border-primary/50 hover:bg-primary/10 hover:text-primary",
            )}
          >
            {tab === option && (
              <ActiveProblemBackground layoutId="trace-state-tab-active" className="bg-ink" />
            )}
            {option}
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1 overflow-auto p-3">
        {tab === "Variables" && (
          <VariablesPanel locals={step.locals} previous={previousStep?.locals ?? []} />
        )}
        {tab === "Call Stack" && <CallStackPanel stack={step.stack} />}
        {tab === "Data Structures" && (
          <DataStructuresPanel
            arrays={step.arrays}
            locals={step.locals}
            previous={previousStep?.arrays ?? []}
            accesses={step.array_accesses}
          />
        )}
      </div>
    </div>
  );
}
