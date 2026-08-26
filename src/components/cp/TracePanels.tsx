import { cn } from "@/lib/utils";
import type { TraceArray, TraceFrame, TraceLocal } from "@/lib/cp-types";

export function VariablesPanel({
  locals,
  previous,
}: {
  locals: TraceLocal[];
  previous: TraceLocal[];
}) {
  if (!locals.length) {
    return <Empty>No locals in scope at this step.</Empty>;
  }
  const before = new Map(previous.map((l) => [l.name, l.value]));

  return (
    <div className="space-y-1.5">
      {locals.map((l) => {
        const prev = before.get(l.name);
        const changed = prev !== undefined && prev !== l.value;
        const isNew = prev === undefined;
        return (
          <div
            key={l.name}
            className={cn(
              "panel flex items-baseline gap-2 px-2.5 py-1.5 font-mono text-xs transition-colors",
              changed && "bg-highlight/60",
              isNew && "bg-ok/25",
            )}
          >
            <span className="font-semibold">{l.name}</span>
            {l.type && (
              <span className="text-[10px] text-muted-foreground">{l.type}</span>
            )}
            <span className="ml-auto max-w-[60%] truncate text-right" title={l.value}>
              {l.value}
            </span>
            {changed && (
              <span className="chip bg-highlight text-[9px] leading-4">changed</span>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function CallStackPanel({ stack }: { stack: TraceFrame[] }) {
  if (!stack.length) return <Empty>Call stack unavailable.</Empty>;

  return (
    <div className="space-y-1.5">
      <div className="text-[10px] uppercase tracking-wide text-muted-foreground">
        depth {stack.length} · top frame first
      </div>
      {stack.map((f, i) => (
        <div
          key={`${f.function}-${i}`}
          style={{ marginLeft: `${Math.min(i, 8) * 10}px` }}
          className={cn(
            "panel flex items-center gap-2 px-2.5 py-1.5 font-mono text-xs",
            i === 0 ? "bg-primary/12 shadow-hard-sm" : "bg-paper",
          )}
        >
          <span className="chip bg-band text-[9px] leading-4">#{stack.length - i - 1}</span>
          <span className="font-semibold">{f.function}</span>
          <span className="ml-auto text-muted-foreground">
            {f.line !== null ? `line ${f.line}` : "—"}
          </span>
        </div>
      ))}
    </div>
  );
}

const INDEXY = /^(i|j|k|l|r|lo|hi|mid|idx|index|pos|left|right|cur|it|p|q)$/;

export function DataStructuresPanel({
  arrays,
  locals,
  previous,
}: {
  arrays: TraceArray[];
  locals: TraceLocal[];
  previous: TraceArray[];
}) {
  if (!arrays.length) {
    return <Empty>No arrays, vectors or pointers in scope at this step.</Empty>;
  }
  const beforeByName = new Map(previous.map((a) => [a.name, a.values]));

  const pointers = locals
    .filter((l) => INDEXY.test(l.name) && /^-?\d+$/.test(l.value.trim()))
    .map((l) => ({ name: l.name, index: Number(l.value.trim()) }));

  return (
    <div className="space-y-4">
      {arrays.map((arr) => {
        const prev = beforeByName.get(arr.name);
        return (
          <div key={arr.name} className="space-y-1.5">
            <div className="flex items-baseline gap-2 font-mono text-xs">
              <span className="font-semibold">{arr.name}</span>
              <span className="text-[10px] text-muted-foreground">{arr.type}</span>
              <span className="ml-auto text-[10px] text-muted-foreground">
                len {arr.values.length}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {arr.values.map((v, i) => {
                const changed = prev && String(prev[i]) !== String(v);
                const marks = pointers.filter((p) => p.index === i);
                return (
                  <div key={i} className="flex w-12 flex-col items-center gap-0.5">
                    <span className="font-mono text-[9px] text-muted-foreground">{i}</span>
                    <div
                      className={cn(
                        "flex h-9 w-full items-center justify-center overflow-hidden border-[1.5px] border-ink bg-paper px-0.5 font-mono text-[11px]",
                        changed && "bg-highlight",
                        marks.length && "shadow-hard-sm",
                      )}
                      title={String(v)}
                    >
                      {String(v)}
                    </div>
                    <div className="h-4 font-mono text-[9px] text-primary">
                      {marks.map((m) => m.name).join(",")}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="panel p-4 text-center text-xs text-muted-foreground">{children}</div>
  );
}
