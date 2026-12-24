import { Terminal } from "lucide-react";

export function BrowserEngineNotice() {
  return (
    <div className="panel-raised flex flex-wrap items-center gap-2 bg-band p-3 text-xs">
      <Terminal className="size-4 shrink-0" />
      <span className="min-w-0 flex-1 leading-5">
        Running on the built-in browser engine — Run and Visualize work right now, no setup. It
        covers the C++ subset these problems use. For real <code className="font-mono">g++</code> +{" "}
        <code className="font-mono">gdb</code> on arbitrary code, start the FastAPI backend in{" "}
        <code className="font-mono">backend/</code> and connect it under <strong>Backend</strong>.
      </span>
    </div>
  );
}
