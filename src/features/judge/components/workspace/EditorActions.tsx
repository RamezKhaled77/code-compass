import { Bug, Check, Copy, Eraser, Loader2, Play } from "lucide-react";

import { Button } from "@/shared/components/ui/button";

export function EditorActions({
  copied,
  running,
  tracing,
  onCopy,
  onReset,
  onRun,
  onVisualize,
}: {
  copied: boolean;
  running: boolean;
  tracing: boolean;
  onCopy: () => void;
  onReset: () => void;
  onRun: () => void;
  onVisualize: () => void;
}) {
  return (
    <div className="ml-auto flex min-w-0 flex-wrap justify-end gap-1.5 sm:gap-2">
      <Button
        size="sm"
        variant="ghost"
        className="gap-1.5"
        title="Copy code (C)"
        aria-label="Copy code"
        onClick={onCopy}
      >
        {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
        <span className="hidden sm:inline">{copied ? "Copied" : "Copy"}</span>
      </Button>
      <Button
        size="sm"
        variant="ghost"
        className="gap-1.5"
        title="Reset to starter code (Shift+R)"
        aria-label="Reset to starter code"
        onClick={onReset}
      >
        <Eraser className="size-4" />
        <span className="hidden sm:inline">Reset</span>
      </Button>
      <Button
        size="sm"
        onClick={onRun}
        disabled={running}
        className="gap-1.5"
        title="Run (R or Ctrl+Enter)"
        aria-label="Run code"
      >
        {running ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />}
        <span className="hidden sm:inline">Run</span>
      </Button>
      <Button
        size="sm"
        variant="outline"
        onClick={onVisualize}
        disabled={tracing}
        className="gap-1.5"
        title="Visualize (V)"
        aria-label="Visualize execution"
      >
        {tracing ? <Loader2 className="size-4 animate-spin" /> : <Bug className="size-4" />}
        <span className="hidden sm:inline">Visualize</span>
      </Button>
    </div>
  );
}
