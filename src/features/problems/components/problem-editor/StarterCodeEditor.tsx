import { CodeEditorContainer } from "@/shared/components/code-editor/CodeEditorContainer";

export function StarterCodeEditor({
  starter,
  onChange,
}: {
  starter: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="panel-raised overflow-hidden">
      <div className="flex items-center gap-2 border-b bg-band px-3 py-2 font-display text-xs font-bold">
        Starter code
        <span className="ml-auto font-mono text-[10px] font-normal text-muted-foreground">
          main.cpp
        </span>
      </div>
      <div className="h-[16rem] sm:h-[20rem]">
        <CodeEditorContainer value={starter} onChange={onChange} />
      </div>
    </div>
  );
}
