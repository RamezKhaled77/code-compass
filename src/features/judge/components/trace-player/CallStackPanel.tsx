import { CallStackFrame } from "@/features/judge/components/trace-player/CallStackFrame";
import { TraceEmpty } from "@/features/judge/components/trace-player/TraceEmpty";
import type { TraceFrame } from "@/shared/types/cp";

export function CallStackPanel({ stack }: { stack: TraceFrame[] }) {
  if (!stack.length) return <TraceEmpty>Call stack unavailable.</TraceEmpty>;

  return (
    <div className="space-y-1.5">
      <div className="text-[10px] uppercase tracking-wide text-muted-foreground">
        depth {stack.length} · top frame first
      </div>
      {stack.map((frame, index) => (
        <CallStackFrame
          key={`${frame.function}-${index}`}
          frame={frame}
          index={index}
          depth={stack.length}
        />
      ))}
    </div>
  );
}
