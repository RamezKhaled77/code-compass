import type { TraceFrame } from "@/shared/types/cp";
import { cn } from "@/shared/utils";

export function CallStackFrame({
  frame,
  index,
  depth,
}: {
  frame: TraceFrame;
  index: number;
  depth: number;
}) {
  return (
    <div
      style={{ marginLeft: `${Math.min(index, 8) * 10}px` }}
      className={cn(
        "panel flex min-w-0 items-center gap-2 px-2.5 py-1.5 font-mono text-xs",
        index === 0 ? "bg-primary/12 shadow-hard-sm" : "bg-paper",
      )}
    >
      <span className="chip bg-band text-[9px] leading-4">#{depth - index - 1}</span>
      <span className="min-w-0 flex-1 truncate font-semibold" title={frame.function}>
        {frame.function}
      </span>
      <span className="ml-auto shrink-0 text-muted-foreground">
        {frame.line !== null ? `line ${frame.line}` : "—"}
      </span>
    </div>
  );
}
