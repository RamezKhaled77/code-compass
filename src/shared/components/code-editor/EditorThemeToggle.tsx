import { Moon, Sun } from "lucide-react";

import type { EditorTheme } from "@/shared/components/code-editor/types";
import { cn } from "@/shared/utils";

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
      className={cn(
        "chip absolute top-1.5 right-2 z-10 gap-1 bg-paper text-[10px] cursor-pointer transition-all hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-none motion-reduce:transition-none",
        theme === "dark" ? "shadow-[2px_2px_0_0_var(--muted-foreground)]" : "shadow-hard-sm",
      )}
    >
      {theme === "dark" ? <Sun className="size-3" /> : <Moon className="size-3" />}
      {theme === "dark" ? "light" : "dark"}
    </button>
  );
}
