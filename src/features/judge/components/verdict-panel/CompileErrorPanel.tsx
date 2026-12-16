import { VerdictBadge } from "@/features/judge/components/verdict-panel/VerdictBadge";

export function CompileErrorPanel({ compilerOutput }: { compilerOutput: string }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <VerdictBadge verdict="CE" full />
        <span className="text-xs text-muted-foreground">g++ rejected the source</span>
      </div>
      <pre className="panel max-h-72 overflow-auto p-3 font-mono text-xs whitespace-pre-wrap">
        {compilerOutput || "No compiler output."}
      </pre>
    </div>
  );
}
