"use client";

import Editor from "@monaco-editor/react";

import { MONACO_OPTIONS } from "@/shared/components/code-editor/constants";
import type { MonacoEditorProps } from "@/shared/components/code-editor/types";

export default function MonacoEditor({
  value,
  onChange,
  height = "100%",
  theme = "light",
  onEditorMount,
}: MonacoEditorProps) {
  return (
    <Editor
      height={height}
      defaultLanguage="cpp"
      theme={theme === "dark" ? "vs-dark" : "vs"}
      value={value}
      {...(onEditorMount ? { onMount: onEditorMount } : {})}
      onChange={(nextValue) => onChange(nextValue ?? "")}
      options={MONACO_OPTIONS}
    />
  );
}
