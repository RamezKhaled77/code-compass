import Editor from "@monaco-editor/react";

interface Props {
  value: string;
  onChange: (value: string) => void;
  height?: string;
  /** Light/dark; remembered across sessions by CodeEditor's toggle. */
  theme?: "light" | "dark";
}

export default function MonacoEditor({ value, onChange, height = "100%", theme = "light" }: Props) {
  return (
    <Editor
      height={height}
      defaultLanguage="cpp"
      theme={theme === "dark" ? "vs-dark" : "vs"}
      value={value}
      onChange={(v) => onChange(v ?? "")}
      options={{
        fontSize: 13,
        fontFamily: "IBM Plex Mono, ui-monospace, monospace",
        minimap: { enabled: false },
        scrollBeyondLastLine: false,
        smoothScrolling: true,
        tabSize: 4,
        automaticLayout: true,
        padding: { top: 12, bottom: 12 },
        renderLineHighlight: "all",
      }}
    />
  );
}
