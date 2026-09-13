import { cn } from "@/lib/utils";
import type { TraceArray, TraceArrayAccess, TraceFrame, TraceLocal } from "@/lib/cp-types";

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
            {l.type && <span className="text-[10px] text-muted-foreground">{l.type}</span>}
            <span className="ml-auto max-w-[60%] truncate text-right" title={l.value}>
              {l.value}
            </span>
            {changed && <span className="chip bg-highlight text-[9px] leading-4">changed</span>}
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

/**
 * Exact subscript info from the backend tracer (`array_accesses`, Stage 3):
 * the container slot this line actually reads/writes, e.g. a[i]. When absent
 * (browser-interpreter traces) the panel falls back to the INDEXY heuristic.
 */
export function DataStructuresPanel({
  arrays,
  locals,
  previous,
  accesses = [],
}: {
  arrays: TraceArray[];
  locals: TraceLocal[];
  previous: TraceArray[];
  accesses?: TraceArrayAccess[] | undefined;
}) {
  if (!arrays.length) {
    return <Empty>No containers (arrays, vectors, maps, …) in scope at this step.</Empty>;
  }
  const beforeByName = new Map(previous.map((a) => [a.name, a.values]));

  // Heuristic index pointers: an index-y local holding an integer value
  // (only used when the engine does not report exact array_accesses).
  const pointers = locals
    .filter((l) => INDEXY.test(l.name) && /^-?\d+$/.test(l.value.trim()))
    .map((l) => ({ name: l.name, index: Number(l.value.trim()) }));

  return (
    <div className="space-y-4">
      {arrays.map((arr) => {
        const prev = beforeByName.get(arr.name);
        // Exact accesses for THIS container, as reported by the tracer.
        const exact = new Map(
          accesses.filter((a) => a.array === arr.name).map((a) => [a.index, a.expr]),
        );
        const isMap =
          arr.indexable === false && !!arr.keys && arr.keys.length === arr.values.length;
        const isStack = arr.indexable === false && /stack/i.test(arr.type);
        const isQueue = arr.indexable === false && !isStack && /queue|deque|list/i.test(arr.type);
        return (
          <ContainerBlock
            key={arr.name}
            arr={arr}
            prev={prev}
            exact={exact}
            pointers={pointers}
            isMap={isMap}
            isStack={isStack}
            isQueue={isQueue}
          />
        );
      })}
    </div>
  );
}

function ContainerBlock({
  arr,
  prev,
  exact,
  pointers,
  isMap,
  isStack,
  isQueue,
}: {
  arr: TraceArray;
  prev: (string | number)[] | undefined;
  exact: Map<number, string>;
  pointers: { name: string; index: number }[];
  isMap: boolean;
  isStack: boolean;
  isQueue: boolean;
}) {
  // Numeric index labels only for genuinely index-addressable containers;
  // maps/sets/stacks/queues are ordered but not index-addressable.
  const ordered = arr.indexable !== false;
  const notIndexed = !ordered && !isMap;
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline gap-2 font-mono text-xs">
        <span className="font-semibold">{arr.name}</span>
        <span className="text-[10px] text-muted-foreground">{arr.type}</span>
        {isMap && <span className="chip bg-band text-[9px]">map · key→value</span>}
        {notIndexed && <span className="chip bg-band text-[9px]">ordered · not indexed</span>}
        <span className="ml-auto text-[10px] text-muted-foreground">len {arr.values.length}</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {arr.values.map((v, i) => {
          const changed = prev && String(prev[i]) !== String(v);
          const exactExpr = exact.get(i);
          const heuristic = pointers.filter((p) => p.index === i).map((p) => p.name);
          const marks = exactExpr
            ? [exactExpr, ...heuristic.filter((n) => n !== exactExpr)]
            : heuristic;
          // gdb pretty-prints string keys with their quotes; strip for display.
          const rawKey = isMap ? String(arr.keys?.[i] ?? "?") : null;
          const key = rawKey?.replace(/^"([\s\S]*)"$/, "$1") ?? null;
          const marker =
            isStack && i === arr.values.length - 1 ? "top" : isQueue && i === 0 ? "front" : null;
          return (
            <div key={i} className="flex w-14 flex-col items-center gap-0.5">
              {ordered && <span className="font-mono text-[9px] text-muted-foreground">{i}</span>}
              {isMap && (
                <span
                  className="max-w-full truncate font-mono text-[9px] text-accent"
                  title={key ?? ""}
                >
                  {key}
                </span>
              )}
              <div
                className={cn(
                  "flex h-9 w-full items-center justify-center overflow-hidden border-[1.5px] border-ink bg-paper px-0.5 font-mono text-[11px]",
                  changed && "bg-highlight",
                  marks.length && "shadow-hard-sm",
                  exactExpr && "border-primary bg-primary/15",
                )}
                title={key ? `${key} → ${v}` : String(v)}
              >
                <span className="truncate">{String(v)}</span>
              </div>
              <div className="h-4 font-mono text-[9px] text-primary">
                {marker && <span className="text-muted-foreground">{marker}</span>}
                {!marker &&
                  marks.map((m, mi) => (
                    <span key={`${m}-${mi}`} className={cn(exactExpr && mi === 0 && "font-bold")}>
                      {mi > 0 && ","}
                      {m}
                    </span>
                  ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <div className="panel p-4 text-center text-xs text-muted-foreground">{children}</div>;
}
