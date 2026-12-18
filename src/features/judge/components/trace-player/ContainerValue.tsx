import type { TraceIndexPointer } from "@/features/judge/components/trace-player/types";
import { cn } from "@/shared/utils";

export function ContainerValue({
  value,
  index,
  changed,
  exactExpression,
  pointers,
  ordered,
  mapKey,
  isStack,
  isQueue,
  isLast,
}: {
  value: string | number;
  index: number;
  changed: boolean;
  exactExpression: string | undefined;
  pointers: TraceIndexPointer[];
  ordered: boolean;
  mapKey: string | null;
  isStack: boolean;
  isQueue: boolean;
  isLast: boolean;
}) {
  const heuristic = pointers
    .filter((pointer) => pointer.index === index)
    .map((pointer) => pointer.name);
  const marks = exactExpression
    ? [exactExpression, ...heuristic.filter((name) => name !== exactExpression)]
    : heuristic;
  const marker = isStack && isLast ? "top" : isQueue && index === 0 ? "front" : null;

  return (
    <div className="flex w-14 flex-col items-center gap-0.5">
      {ordered && <span className="font-mono text-[9px] text-muted-foreground">{index}</span>}
      {mapKey !== null && (
        <span className="max-w-full truncate font-mono text-[9px] text-accent" title={mapKey}>
          {mapKey}
        </span>
      )}
      <div
        className={cn(
          "flex h-9 w-full items-center justify-center overflow-hidden border-[1.5px] border-ink bg-paper px-0.5 font-mono text-[11px]",
          changed && "bg-highlight",
          marks.length && "shadow-hard-sm",
          exactExpression && "border-primary bg-primary/15",
        )}
        title={mapKey ? `${mapKey} → ${value}` : String(value)}
      >
        <span className="truncate">{String(value)}</span>
      </div>
      <div className="h-4 font-mono text-[9px] text-primary">
        {marker && <span className="text-muted-foreground">{marker}</span>}
        {!marker &&
          marks.map((mark, markIndex) => (
            <span
              key={`${mark}-${markIndex}`}
              className={cn(exactExpression && markIndex === 0 && "font-bold")}
            >
              {markIndex > 0 && ","}
              {mark}
            </span>
          ))}
      </div>
    </div>
  );
}
