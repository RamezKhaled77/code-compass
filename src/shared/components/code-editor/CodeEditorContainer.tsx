"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

import { EDITOR_THEME_KEY } from "@/shared/components/code-editor/constants";
import { EditorSkeleton } from "@/shared/components/code-editor/EditorSkeleton";
import { EditorThemeToggle } from "@/shared/components/code-editor/EditorThemeToggle";
import type { CodeEditorProps, EditorTheme } from "@/shared/components/code-editor/types";

const MonacoEditor = dynamic(() => import("@/shared/components/code-editor/MonacoEditor"), {
  ssr: false,
  loading: EditorSkeleton,
});

function loadTheme(): EditorTheme {
  try {
    return window.localStorage.getItem(EDITOR_THEME_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

// Composes the dynamically loaded Monaco editor with its persistent theme control.
export function CodeEditorContainer({ value, onChange, onEditorMount }: CodeEditorProps) {
  const [theme, setTheme] = useState<EditorTheme>("light");

  useEffect(() => {
    setTheme(loadTheme());
  }, []);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    try {
      window.localStorage.setItem(EDITOR_THEME_KEY, next);
    } catch {
      // Storage unavailable: the theme change still applies for this session.
    }
  };

  return (
    <div className="relative h-full overflow-hidden">
      <EditorThemeToggle theme={theme} onToggle={toggleTheme} />
      <MonacoEditor
        value={value}
        onChange={onChange}
        theme={theme}
        {...(onEditorMount ? { onEditorMount } : {})}
      />
    </div>
  );
}
