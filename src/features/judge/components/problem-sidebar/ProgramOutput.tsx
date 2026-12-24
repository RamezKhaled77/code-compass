import { Loader2 } from "lucide-react";

export function ProgramOutput({
  output,
  isCompileError,
  running,
}: {
  output: string | null;
  isCompileError: boolean;
  running: boolean;
}) {
  return (
    <div className="pt-1">
      <div className="flex items-center gap-2">
        <span className="font-display text-xs font-bold">
          {isCompileError ? "Compiler output" : "Program output"}
        </span>
        {running && <Loader2 className="size-3 animate-spin" />}
      </div>
      <pre className="panel mt-1 max-h-40 min-h-10 overflow-auto p-2 font-mono text-xs whitespace-pre-wrap">
        {output?.length
          ? output
          : output === ""
            ? "(no output)"
            : "Run your code to see its output here."}
      </pre>
    </div>
  );
}
