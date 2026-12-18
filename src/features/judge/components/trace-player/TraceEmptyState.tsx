import { TraceHeader } from "@/features/judge/components/trace-player/TraceHeader";

export function TraceEmptyState({
  problemTitle,
  error,
  onClose,
}: {
  problemTitle?: string | undefined;
  error?: string | undefined;
  onClose: () => void;
}) {
  return (
    <section className="panel-raised space-y-3 p-4">
      <TraceHeader onClose={onClose} subtitle="no steps captured" problemTitle={problemTitle} />
      <pre className="panel p-3 font-mono text-xs whitespace-pre-wrap">
        {error || "The tracer returned no steps for this program."}
      </pre>
    </section>
  );
}
