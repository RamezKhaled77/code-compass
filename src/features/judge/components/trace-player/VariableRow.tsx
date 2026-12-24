import type { TraceLocal } from "@/shared/types/cp";
import { cn } from "@/shared/utils";

export function VariableRow({
  local,
  previousValue,
}: {
  local: TraceLocal;
  previousValue: string | undefined;
}) {
  const changed = previousValue !== undefined && previousValue !== local.value;
  const isNew = previousValue === undefined;

  return (
    <div
      className={cn(
        "panel flex items-baseline gap-2 px-2.5 py-1.5 font-mono text-xs transition-colors",
        changed && "bg-highlight/60",
        isNew && "bg-ok/25",
      )}
    >
      <span className="font-semibold">{local.name}</span>
      {local.type && <span className="text-[10px] text-muted-foreground">{local.type}</span>}
      <span className="ml-auto max-w-[60%] truncate text-right" title={local.value}>
        {local.value}
      </span>
      {changed && <span className="chip bg-highlight text-[9px] leading-4">changed</span>}
    </div>
  );
}
