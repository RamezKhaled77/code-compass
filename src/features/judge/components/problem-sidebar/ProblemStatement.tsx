import type { Problem } from "@/shared/types/cp";

export function ProblemStatement({ problem }: { problem: Problem }) {
  return (
    <div className="panel-raised space-y-2 p-3">
      <h2 className="font-display text-sm font-bold">{problem.title}</h2>
      <p className="text-xs leading-5 text-muted-foreground">{problem.statement}</p>
      <div className="flex flex-wrap gap-1.5 font-mono">
        <span className="chip bg-band">{problem.difficulty}</span>
        <span className="chip bg-band">{problem.time_limit_ms} ms</span>
        <span className="chip bg-band">{problem.memory_mb} MB</span>
      </div>
    </div>
  );
}
