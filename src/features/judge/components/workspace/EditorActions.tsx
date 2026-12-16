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
    <div className="ml-auto flex gap-2">
      <Button size="sm" variant="ghost" className="gap-1.5" title="Copy code (C)" onClick={onCopy}>
        {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
        {copied ? "Copied" : "Copy"}
      </Button>
      <Button
        size="sm"
        variant="ghost"
        className="gap-1.5"
        title="Reset to starter code (Shift+R)"
        onClick={onReset}
      >
        <Eraser className="size-4" />
        Reset
      </Button>
      <Button
        size="sm"
        onClick={onRun}
        disabled={running}
        className="gap-1.5"
        title="Run (R or Ctrl+Enter)"
      >
        {running ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />}
        Run
      </Button>
      <Button
        size="sm"
        variant="outline"
        onClick={onVisualize}
        disabled={tracing}
        className="gap-1.5"
        title="Visualize (V)"
      >
        {tracing ? <Loader2 className="size-4 animate-spin" /> : <Bug className="size-4" />}
        Visualize
      </Button>
    </div>
  );
}
