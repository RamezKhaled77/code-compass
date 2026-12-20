import type { ReactNode } from "react";

import { ComplexityPanel } from "@/features/judge/components/ComplexityPanel";
import { EngineBadge } from "@/features/judge/components/EngineBadge";
import { TracePlayerContainer } from "@/features/judge/components/trace-player/TracePlayerContainer";
import type { EngineKind } from "@/features/judge/types";
import type { TraceResponse } from "@/shared/types/cp";

export function TraceSection({
  trace,
  engine,
  source,
  problemTitle,
  onClose,
  share,
}: {
  trace: TraceResponse;
  engine: EngineKind;
  source: string;
  problemTitle: string;
  onClose: () => void;
  share: ReactNode;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 text-xs">
        <span className="font-display font-bold">Trace source</span>
        <EngineBadge engine={engine} />
      </div>
      {trace.complexity && <ComplexityPanel estimate={trace.complexity} />}
      <TracePlayerContainer
        trace={trace}
        source={source}
        problemTitle={problemTitle}
        onClose={onClose}
        actions={share}
        engine={engine}
      />
    </div>
  );
}
