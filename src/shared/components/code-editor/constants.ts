export const EDITOR_THEME_KEY = "cpjudge.editor-theme";

export const MONACO_OPTIONS = {
  fontSize: 13,
  fontFamily: "IBM Plex Mono, ui-monospace, monospace",
  minimap: { enabled: false },
  scrollBeyondLastLine: false,
  smoothScrolling: true,
  tabSize: 4,
  automaticLayout: true,
  padding: { top: 12, bottom: 12 },
  renderLineHighlight: "all" as const,
};
