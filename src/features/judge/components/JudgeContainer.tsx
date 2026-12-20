"use client";

import type { OnMount } from "@monaco-editor/react";
import { useRef } from "react";

import { BrowserEngineNotice } from "@/features/judge/components/BrowserEngineNotice";
import { JudgeHeader } from "@/features/judge/components/JudgeHeader";
import { JudgeIntro } from "@/features/judge/components/JudgeIntro";
import { ShortcutsDialog } from "@/features/judge/components/ShortcutsDialog";
import { ProblemSidebarContainer } from "@/features/judge/components/problem-sidebar/ProblemSidebarContainer";
import { WorkspaceContainer } from "@/features/judge/components/workspace/WorkspaceContainer";
import { useJudge } from "@/features/judge/hooks/useJudge";

// Composes the judge header, problem sidebar, editor workspace, and trace/verdict sections.
export function JudgeContainer() {
  const judge = useJudge();
  const editorRef = useRef<Parameters<OnMount>[0] | null>(null);
  const onEditorMount: OnMount = (editor) => {
    editorRef.current = editor;
  };
  const revealLine = (line: number) => {
    const editor = editorRef.current;
    if (!editor) return;
    editor.revealLineInCenter(line);
    editor.setPosition({ lineNumber: line, column: 1 });
    editor.focus();
  };

  return (
    <main className="min-h-screen bg-background">
      <JudgeHeader
        connected={judge.connected}
        onBackendChange={judge.refreshBackend}
        onShortcutsOpen={() => judge.setShortcutsOpen(true)}
      />
      <ShortcutsDialog open={judge.shortcutsOpen} onOpenChange={judge.setShortcutsOpen} />

      <div className="mx-auto max-w-7xl space-y-4 px-3 py-5 sm:px-4 sm:py-6">
        <JudgeIntro />
        {!judge.connected && <BrowserEngineNotice />}

        <div className="grid items-start gap-4 md:grid-cols-[220px_minmax(0,1fr)] lg:grid-cols-[260px_minmax(0,1fr)]">
          <ProblemSidebarContainer
            expectedOutput={judge.expectedOutput}
            inputRef={judge.inputRef}
            isCompileError={judge.submission?.verdict === "CE"}
            isPlayground={judge.isPlayground}
            problem={judge.problem}
            problemId={judge.problemId}
            problems={judge.problems}
            programOutput={judge.programOutput}
            running={judge.running}
            traceInput={judge.traceInput}
            onExpectedOutputChange={judge.setExpectedOutput}
            onProblemSelect={judge.selectProblem}
            onTraceInputChange={judge.setTraceInput}
          />
          <WorkspaceContainer
            code={judge.code}
            connected={judge.connected}
            copied={judge.copied}
            running={judge.running}
            submission={judge.submission}
            submissionEngine={judge.submissionEngine}
            submissionContext={judge.submissionContext}
            traceProblemId={judge.traceProblemId}
            traceStdin={judge.traceStdin}
            trace={judge.trace}
            traceEngine={judge.traceEngine}
            traceProblemTitle={judge.traceProblemTitle}
            tracedSource={judge.tracedSource}
            tracing={judge.tracing}
            customInput={judge.traceInput}
            onCloseTrace={judge.closeTrace}
            onCodeChange={judge.updateCode}
            onCopy={judge.copyCode}
            onReset={judge.resetCode}
            onRun={judge.run}
            onVisualize={judge.visualize}
            onRevealLine={revealLine}
            onEditorMount={onEditorMount}
          />
        </div>
      </div>
    </main>
  );
}
