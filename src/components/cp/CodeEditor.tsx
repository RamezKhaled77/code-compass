import { Moon, Sun } from "lucide-react";
import { ClientOnly } from "@tanstack/react-router";
import { Suspense, lazy, useState } from "react";

const MonacoEditor = lazy(() => import("./MonacoEditor"));

const THEME_KEY = "cpjudge.editor-theme";
export type EditorTheme = "light" | "dark";

function loadTheme(): EditorTheme {
  try {
    return window.localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

function Skeleton() {
  return (
    <div className="flex h-full items-center justify-center bg-muted font-mono text-xs text-muted-foreground">
      loading editor…
    </div>
  );
}

export function CodeEditor({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const [theme, setTheme] = useState<EditorTheme>(loadTheme);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    try {
      window.localStorage.setItem(THEME_KEY, next);
    } catch {
      /* storage unavailable — theme just won't persist */
    }
  };

  return (
    <div className="relative h-full overflow-hidden">
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={
          theme === "dark" ? "Switch editor to light theme" : "Switch editor to dark theme"
        }
        title="Toggle editor theme"
        className="chip absolute top-1.5 right-2 z-10 gap-1 bg-paper text-[10px] shadow-hard-sm"
      >
        {theme === "dark" ? <Sun className="size-3" /> : <Moon className="size-3" />}
        {theme === "dark" ? "light" : "dark"}
      </button>
      <ClientOnly fallback={<Skeleton />}>
        <Suspense fallback={<Skeleton />}>
          <MonacoEditor value={value} onChange={onChange} theme={theme} />
        </Suspense>
      </ClientOnly>
    </div>
  );
}
