import { AlertTriangle } from "lucide-react";

export function CompilerWarning({ output }: { output: string }) {
  return (
    <div className="panel flex gap-2 p-2 text-xs">
      <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
      <pre className="overflow-auto font-mono whitespace-pre-wrap">{output}</pre>
    </div>
  );
}
