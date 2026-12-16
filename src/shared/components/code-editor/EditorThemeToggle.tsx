import { Moon, Sun } from "lucide-react";

import type { EditorTheme } from "@/shared/components/code-editor/types";

export function EditorThemeToggle({
  theme,
  onToggle,
}: {
  theme: EditorTheme;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={theme === "dark" ? "Switch editor to light theme" : "Switch editor to dark theme"}
      title="Toggle editor theme"
      className="chip absolute top-1.5 right-2 z-10 gap-1 bg-paper text-[10px] shadow-hard-sm"
    >
      {theme === "dark" ? <Sun className="size-3" /> : <Moon className="size-3" />}
      {theme === "dark" ? "light" : "dark"}
    </button>
  );
}
