import { TraceEmpty } from "@/features/judge/components/trace-player/TraceEmpty";
import { VariableRow } from "@/features/judge/components/trace-player/VariableRow";
import type { TraceLocal } from "@/shared/types/cp";

export function VariablesPanel({
  locals,
  previous,
}: {
  locals: TraceLocal[];
  previous: TraceLocal[];
}) {
  if (!locals.length) return <TraceEmpty>No locals in scope at this step.</TraceEmpty>;
  const before = new Map(previous.map((local) => [local.name, local.value]));

  return (
    <div className="space-y-1.5">
      {locals.map((local) => (
        <VariableRow key={local.name} local={local} previousValue={before.get(local.name)} />
      ))}
    </div>
  );
}
