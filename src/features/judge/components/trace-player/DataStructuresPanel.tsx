import { ContainerBlock } from "@/features/judge/components/trace-player/ContainerBlock";
import { TraceEmpty } from "@/features/judge/components/trace-player/TraceEmpty";
import { INDEXY_LOCAL } from "@/features/judge/components/trace-player/constants";
import type { TraceArray, TraceArrayAccess, TraceLocal } from "@/shared/types/cp";

/** Uses exact backend accesses when present, with local-name pointers as a browser fallback. */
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
    return <TraceEmpty>No containers (arrays, vectors, maps, …) in scope at this step.</TraceEmpty>;
  }
  const beforeByName = new Map(previous.map((array) => [array.name, array.values]));
  const pointers = locals
    .filter((local) => INDEXY_LOCAL.test(local.name) && /^-?\d+$/.test(local.value.trim()))
    .map((local) => ({ name: local.name, index: Number(local.value.trim()) }));

  return (
    <div className="space-y-4">
      {arrays.map((array) => {
        const exact = new Map(
          accesses
            .filter((access) => access.array === array.name)
            .map((access) => [access.index, access.expr]),
        );
        const isMap =
          array.indexable === false && !!array.keys && array.keys.length === array.values.length;
        const isStack = array.indexable === false && /stack/i.test(array.type);
        const isQueue =
          array.indexable === false && !isStack && /queue|deque|list/i.test(array.type);
        return (
          <ContainerBlock
            key={array.name}
            array={array}
            previousValues={beforeByName.get(array.name)}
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
