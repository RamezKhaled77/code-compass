import type { ComplexityEstimate } from "@/shared/lib/cpp-complexity";

export function ComplexityPanel({ estimate }: { estimate: ComplexityEstimate }) {
  return (
    <section className="space-y-2 rounded-md border bg-band p-3" aria-label="Complexity estimate">
      <h3 className="font-display text-sm font-bold">Complexity estimate</h3>
      <dl className="grid gap-2 sm:grid-cols-2">
        <div>
          <dt className="text-xs text-muted-foreground">Time</dt>
          <dd className="font-mono text-sm">{estimate.time ?? "Unknown"}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Auxiliary space</dt>
          <dd className="font-mono text-sm">{estimate.space ?? "Unknown"}</dd>
        </div>
      </dl>
      <p className="text-xs text-muted-foreground">
        Source-based upper-bound estimates. Input symbols represent sizes or numeric bounds.
      </p>
      {estimate.notes.length > 0 && (
        <ul className="list-disc space-y-1 pl-4 text-xs text-muted-foreground">
          {estimate.notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
