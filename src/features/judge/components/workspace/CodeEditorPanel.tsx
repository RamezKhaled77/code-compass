import { EditorActions } from "@/features/judge/components/workspace/EditorActions";
import { CodeEditorContainer } from "@/shared/components/code-editor/CodeEditorContainer";

export function CodeEditorPanel({
  code,
  copied,
  running,
  tracing,
  onCodeChange,
  onCopy,
  onReset,
  onRun,
  onVisualize,
  onEditorMount,
}: {
  code: string;
  copied: boolean;
  running: boolean;
  tracing: boolean;
  onCodeChange: (value: string) => void;
  onCopy: () => void;
  onReset: () => void;
  onRun: () => void;
  onVisualize: () => void;
  onEditorMount: NonNullable<import("@monaco-editor/react").OnMount>;
}) {
  return (
    <div className="panel-raised overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b bg-band px-3 py-2">
        <span className="shrink-0 font-mono text-xs">main.cpp</span>
        <EditorActions
          copied={copied}
          running={running}
          tracing={tracing}
          onCopy={onCopy}
          onReset={onReset}
          onRun={onRun}
          onVisualize={onVisualize}
        />
      </div>
      <div className="h-[20rem] sm:h-[26rem]">
        <CodeEditorContainer value={code} onChange={onCodeChange} onEditorMount={onEditorMount} />
      </div>
    </div>
  );
}
