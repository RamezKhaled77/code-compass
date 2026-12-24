import type { OnMount } from "@monaco-editor/react";

export type EditorTheme = "light" | "dark";

export type CodeEditorProps = {
  value: string;
  onChange: (value: string) => void;
  onEditorMount?: OnMount;
};

export type MonacoEditorProps = CodeEditorProps & {
  height?: string;
  theme?: EditorTheme;
};
