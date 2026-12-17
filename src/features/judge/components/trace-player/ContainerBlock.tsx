import { ContainerValue } from "@/features/judge/components/trace-player/ContainerValue";
import type { TraceIndexPointer } from "@/features/judge/components/trace-player/types";
import type { TraceArray } from "@/shared/types/cp";

export function ContainerBlock({
  array,
  previousValues,
  exact,
  pointers,
  isMap,
  isStack,
  isQueue,
}: {
  array: TraceArray;
  previousValues: (string | number)[] | undefined;
  exact: Map<number, string>;
  pointers: TraceIndexPointer[];
  isMap: boolean;
  isStack: boolean;
  isQueue: boolean;
}) {
  const ordered = array.indexable !== false;
  const notIndexed = !ordered && !isMap;

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-baseline gap-2 font-mono text-xs">
        <span className="font-semibold">{array.name}</span>
        <span className="text-[10px] text-muted-foreground">{array.type}</span>
        {isMap && <span className="chip bg-band text-[9px]">map · key→value</span>}
        {notIndexed && <span className="chip bg-band text-[9px]">ordered · not indexed</span>}
        <span className="ml-auto text-[10px] text-muted-foreground">len {array.values.length}</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {array.values.map((value, index) => {
          const rawKey = isMap ? String(array.keys?.[index] ?? "?") : null;
          const mapKey = rawKey?.replace(/^"([\s\S]*)"$/, "$1") ?? null;
          return (
            <ContainerValue
              key={index}
              value={value}
              index={index}
              changed={
                previousValues !== undefined && String(previousValues[index]) !== String(value)
              }
              exactExpression={exact.get(index)}
              pointers={pointers}
              ordered={ordered}
              mapKey={mapKey}
              isStack={isStack}
              isQueue={isQueue}
              isLast={index === array.values.length - 1}
            />
          );
        })}
      </div>
    </div>
  );
}
