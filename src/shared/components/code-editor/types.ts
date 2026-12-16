export type EditorTheme = "light" | "dark";

export type CodeEditorProps = {
  value: string;
  onChange: (value: string) => void;
};

export type MonacoEditorProps = CodeEditorProps & {
  height?: string;
  theme?: EditorTheme;
};
