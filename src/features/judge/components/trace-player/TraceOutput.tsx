export function TraceOutput({ output }: { output: string }) {
  return (
    <div className="border-t bg-muted/60 px-3 py-2">
      <div className="mb-1 text-[10px] uppercase tracking-wide text-muted-foreground">
        Program output
      </div>
      <pre className="panel w-fit max-w-full max-h-28 overflow-auto p-2 font-mono text-xs whitespace-pre-wrap">
        {output}
      </pre>
    </div>
  );
}
