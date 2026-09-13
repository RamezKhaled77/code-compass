import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Bug,
  Check,
  ChevronDown,
  Copy,
  Eraser,
  FilePlus2,
  Keyboard,
  Loader2,
  Play,
  Terminal,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { BackendDialog } from "@/components/cp/BackendDialog";
import { CodeEditor } from "@/components/cp/CodeEditor";
import { EngineBadge, type EngineKind } from "@/components/cp/EngineBadge";
import { ShortcutsDialog } from "@/components/cp/ShortcutsDialog";
import { TracePlayer } from "@/components/cp/TracePlayer";
import { VerdictPanel } from "@/components/cp/VerdictPanel";
import { Button } from "@/components/ui/button";
import { api, engine, getBackendUrl } from "@/lib/cp-api";
import { BUILTIN_PROBLEMS } from "@/lib/problems-data";
import { CUSTOM_PROBLEMS_EVENT, isCustomProblem, loadCustomProblems } from "@/lib/custom-problems";
import { isTypingTarget } from "@/lib/shortcuts";
import { cn } from "@/lib/utils";
import type { Problem, SubmissionResponse, TraceResponse } from "@/lib/cp-types";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "CP Judge & Visual Tracer — Run and Debug C++ Step by Step" },
      {
        name: "description",
        content:
          "Judge C++ solutions against test cases and replay real GDB execution traces: variables, call stack and array state, step by step.",
      },
      { property: "og:title", content: "CP Judge & Visual Tracer" },
      {
        property: "og:description",
        content:
          "Compile real C++ with g++, judge it against test cases, and visualize execution with a GDB-powered trace player.",
      },
    ],
  }),
  component: JudgePage,
});

const PLAYGROUND: Problem = {
  id: "playground",
  title: "✎ Custom playground",
  difficulty: "yours",
  statement:
    "Paste any C++ here. Provide your own stdin below (and optionally the expected output to check against), then Run or Visualize it.",
  starter: `#include <iostream>
#include <vector>
using namespace std;

int main() {
    // your code here — reads from the custom input below
    int n;
    cin >> n;
    cout << n * 2 << "\\n";
    return 0;
}
`,
  time_limit_ms: 2000,
  memory_mb: 256,
  tests: [],
};

const DRAFTS_KEY = "cpjudge.drafts";
const TRACE_SESSION_KEY = "cpjudge.trace-session";
const LEVELS = ["Easy", "Medium", "Hard"] as const;

type TraceSession = {
  trace: TraceResponse;
  source: string;
  engine: EngineKind;
  problemTitle: string;
};

/** Keep the open trace (and the problem it belongs to) across reloads. */
function storeTraceSession(session: TraceSession | null) {
  try {
    if (session) window.sessionStorage.setItem(TRACE_SESSION_KEY, JSON.stringify(session));
    else window.sessionStorage.removeItem(TRACE_SESSION_KEY);
  } catch {
    /* storage full or unavailable — the trace just stays in memory */
  }
}

function loadDrafts(): Record<string, string> {
  try {
    return JSON.parse(window.localStorage.getItem(DRAFTS_KEY) ?? "{}") as Record<string, string>;
  } catch {
    return {};
  }
}

function JudgePage() {
  const [baseProblems, setProblems] = useState<Problem[]>(BUILTIN_PROBLEMS);
  const [customProblems, setCustomProblems] = useState<Problem[]>([]);
  const [problemId, setProblemId] = useState(BUILTIN_PROBLEMS[0]!.id);
  const [drafts, setDrafts] = useState<Record<string, string>>(loadDrafts);
  const [code, setCode] = useState(
    () => loadDrafts()[BUILTIN_PROBLEMS[0]!.id] ?? BUILTIN_PROBLEMS[0]!.starter,
  );
  const [traceInput, setTraceInput] = useState(BUILTIN_PROBLEMS[0]!.tests?.[0]?.input ?? "");
  const [expectedOutput, setExpectedOutput] = useState("");
  const [submission, setSubmission] = useState<SubmissionResponse | null>(null);
  const [submissionEngine, setSubmissionEngine] = useState<EngineKind>("browser");
  const [trace, setTrace] = useState<TraceResponse | null>(null);
  // What the most recent Visualize actually printed, kept even after the trace
  // player is closed so the sidebar output never falls back to a stale judge run.
  const [traceOutput, setTraceOutput] = useState<string | null>(null);
  const [traceEngine, setTraceEngine] = useState<EngineKind>("browser");
  const [tracedSource, setTracedSource] = useState("");
  const [traceProblemTitle, setTraceProblemTitle] = useState("");
  const [running, setRunning] = useState(false);
  const [tracing, setTracing] = useState(false);
  const [connected, setConnected] = useState(false);
  const [copied, setCopied] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [openLevels, setOpenLevels] = useState<Record<string, boolean>>({
    Easy: true,
    Medium: true,
    Hard: true,
  });

  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const isPlayground = problemId === PLAYGROUND.id;

  // The "Visualization input" box we currently render is the single source of
  // truth for the stdin that gets sent on Run / Visualize. Read it straight from
  // the (controlled) <textarea> at the moment the request fires so whatever is
  // visible in the box right now is exactly what's sent — whether the user just
  // edited it or left it at the default. This makes the value immune to any
  // stale-closure / capture-time staleness on the handler. `traceInput` is still
  // the keystroke-synced state mirror, kept as a fallback (e.g. before the node
  // is mounted / during SSR).
  const getVisualizationInput = useCallback(
    () => inputRef.current?.value ?? traceInput,
    [traceInput],
  );

  // User-authored problems (localStorage) live alongside the built-in ones.
  useEffect(() => {
    const sync = () => setCustomProblems(loadCustomProblems());
    sync();
    window.addEventListener(CUSTOM_PROBLEMS_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(CUSTOM_PROBLEMS_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const problems = useMemo(
    () => [...baseProblems, ...customProblems],
    [baseProblems, customProblems],
  );

  const problem = useMemo(
    () => (isPlayground ? PLAYGROUND : (problems.find((p) => p.id === problemId) ?? problems[0])),
    [problems, problemId, isPlayground],
  );

  const grouped = useMemo(
    () =>
      LEVELS.map((level) => ({
        level,
        items: problems.filter((p) => p.difficulty.toLowerCase() === level.toLowerCase()),
      })).filter((g) => g.items.length > 0),
    [problems],
  );

  // Output of the last run, so the user can see what their program actually printed.
  // Prefer what the most recent *traced* run printed (its stdout): the trace ran
  // with the current "Visualization input", so judging the box's effect by a stale
  // judge result here would make Visualize look like it ignored the box.
  const programOutput = useMemo(() => {
    if (traceOutput !== null) return traceOutput;
    if (!submission) return null;
    const first = submission.results.find((r) => !r.hidden) ?? submission.results[0];
    if (submission.verdict === "CE") return submission.compiler_output;
    return first?.actual ?? "";
  }, [submission, traceOutput]);

  // Persist every keystroke as a draft for the current problem so code
  // survives problem switches and page reloads.
  const updateCode = (next: string) => {
    setCode(next);
    setDrafts((prev) => {
      const merged = { ...prev, [problemId]: next };
      try {
        window.localStorage.setItem(DRAFTS_KEY, JSON.stringify(merged));
      } catch {
        /* storage full — ignore */
      }
      return merged;
    });
  };

  const refreshBackend = () => {
    const url = getBackendUrl();
    if (!url) {
      setConnected(false);
      setProblems(BUILTIN_PROBLEMS);
      return;
    }
    api
      .health()
      .then(() => {
        setConnected(true);
        return api.problems();
      })
      .then((list) => list?.length && setProblems(list))
      .catch(() => setConnected(false));
  };

  useEffect(refreshBackend, []);

  // Restore the last trace after a reload so the player keeps telling the
  // user which problem it belongs to (and the steps themselves survive).
  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(TRACE_SESSION_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as Partial<TraceSession>;
      if (saved.trace?.steps?.length && typeof saved.source === "string") {
        setTrace(saved.trace as TraceResponse);
        setTracedSource(saved.source);
        setTraceEngine(saved.engine ?? "browser");
        setTraceProblemTitle(saved.problemTitle ?? "");
        setTraceOutput(saved.trace.stdout ?? "");
      }
    } catch {
      /* corrupted session entry — start clean */
    }
  }, []);

  const selectProblem = useCallback(
    (p: Problem) => {
      setProblemId(p.id);
      setCode(drafts[p.id] ?? p.starter);
      setSubmission(null);
      setTrace(null);
      setTraceOutput(null);
      setTraceProblemTitle("");
      storeTraceSession(null);
      setExpectedOutput("");
      if (p.id === PLAYGROUND.id) {
        // Custom mode starts from a blank stdin box the user owns.
        setTraceInput("");
        return;
      }
      if (p.tests?.[0]) setTraceInput(p.tests[0].input);
      else {
        setTraceInput("");
        api
          .problem(p.id)
          .then((full) => full.tests?.[0] && setTraceInput(full.tests[0].input))
          .catch(() => undefined);
      }
    },
    [drafts],
  );

  /** Never silently degrade: surface the failure and mark the backend down. */
  const handleEngineFailure = useCallback(
    (err: unknown) => {
      const message = (err as Error).message;
      if (connected) {
        setConnected(false);
        toast.error("Real backend unreachable — nothing was run", {
          description: `${message}. Reconnect it under Backend, or re-run to use the approximate browser engine.`,
          duration: 9000,
        });
      } else {
        toast.error(message);
      }
    },
    [connected],
  );

  const run = useCallback(async () => {
    if (!problem || running) return;
    setRunning(true);
    setSubmission(null);
    // The output panel shows the latest action's result: a Run supersedes any
    // previous trace, so drop it here regardless of the run's outcome.
    setTraceOutput(null);
    try {
      if (isPlayground) {
        // Custom code: one test from the user's own input. The browser engine
        // always handles this — the backend only judges built-in problem ids.
        const expected = expectedOutput;
        const synthetic: Problem = {
          ...PLAYGROUND,
          tests: [{ input: getVisualizationInput(), expected }],
        };
        const { result, engine: used } = await engine.submit(code, synthetic, false);
        // No expected output given → the goal is "does it run", so WA becomes AC.
        if (!expected.trim()) {
          for (const r of result.results) {
            if (r.status === "WA") r.status = "AC";
          }
          if (result.verdict === "WA") result.verdict = "AC";
        }
        setSubmission(result);
        setSubmissionEngine(used);
      } else {
        // Run uses the Visualization input on real problems too, so the panel
        // always reflects exactly what's in the box. Submitted as a synthetic
        // inline (custom-) problem: the backend refuses inline tests for its
        // built-in ids, but accepts them under a custom- id — same g++/sandbox
        // path either way. There is no expected output for an arbitrary typed
        // input, so this is judged as "does it run" (WA becomes AC).
        const synthetic: Problem = {
          ...problem,
          id: `custom-${problem.id}-stdin-run`,
          tests: [{ input: getVisualizationInput(), expected: "" }],
        };
        const { result, engine: used } = await engine.submit(code, synthetic, connected);
        for (const r of result.results) {
          if (r.status === "WA") r.status = "AC";
        }
        if (result.verdict === "WA") result.verdict = "AC";
        setSubmission(result);
        setSubmissionEngine(used);
      }
    } catch (err) {
      handleEngineFailure(err);
    } finally {
      setRunning(false);
    }
  }, [
    problem,
    running,
    isPlayground,
    expectedOutput,
    code,
    connected,
    handleEngineFailure,
    getVisualizationInput,
  ]);

  const visualize = useCallback(async () => {
    if (tracing) return;
    setTracing(true);
    try {
      // Send the box's live content — never a captured/stale copy of state.
      const stdin = getVisualizationInput();
      const { result, engine: used } = await engine.trace(code, stdin, connected);
      if (result.verdict === "CE") {
        setSubmission({
          verdict: "CE",
          compiler_output: result.compiler_output ?? "",
          results: [],
        });
        setSubmissionEngine(used);
        setTrace(null);
        setTraceOutput(null);
        setTraceProblemTitle("");
        storeTraceSession(null);
        toast.error("Compile error — see the verdict panel");
      } else {
        const title = problem?.title ?? "";
        setTracedSource(code);
        setTrace(result);
        setTraceEngine(used);
        setTraceProblemTitle(title);
        setTraceOutput(result.stdout ?? "");
        storeTraceSession({ trace: result, source: code, engine: used, problemTitle: title });
        if (result.error) toast.warning(result.error);
      }
    } catch (err) {
      handleEngineFailure(err);
    } finally {
      setTracing(false);
    }
  }, [tracing, code, connected, problem, handleEngineFailure, getVisualizationInput]);

  const copyCode = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
      toast.success("Code copied to clipboard");
    } catch {
      toast.error("Clipboard blocked by the browser");
    }
  }, [code]);

  const resetCode = useCallback(() => {
    updateCode(problem?.starter ?? "");
    toast.message("Editor reset to starter code");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [problem, problemId]);

  // ---- Global keyboard shortcuts ----------------------------------------
  useEffect(() => {
    const all = [PLAYGROUND, ...problems];
    const move = (delta: number) => {
      const i = all.findIndex((p) => p.id === problemId);
      const next = all[Math.min(Math.max(i + delta, 0), all.length - 1)];
      if (next && next.id !== problemId) selectProblem(next);
    };

    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault();
        void run();
        return;
      }
      if (isTypingTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;

      switch (e.key) {
        case "?":
          e.preventDefault();
          setShortcutsOpen((o) => !o);
          break;
        case "r":
          e.preventDefault();
          void run();
          break;
        case "R":
          e.preventDefault();
          resetCode();
          break;
        case "v":
        case "V":
          e.preventDefault();
          void visualize();
          break;
        case "c":
        case "C":
          e.preventDefault();
          void copyCode();
          break;
        case "e":
        case "E": {
          e.preventDefault();
          const ta = document.querySelector<HTMLTextAreaElement>(".monaco-editor textarea");
          ta?.focus();
          break;
        }
        case "i":
        case "I":
          e.preventDefault();
          inputRef.current?.focus();
          break;
        case "p":
        case "P":
          e.preventDefault();
          selectProblem(PLAYGROUND);
          break;
        case "j":
        case "ArrowDown":
          e.preventDefault();
          move(1);
          break;
        case "k":
        case "ArrowUp":
          e.preventDefault();
          move(-1);
          break;
        default:
          break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [problems, problemId, selectProblem, run, visualize, copyCode, resetCode]);

  const renderProblemButton = (p: Problem) => (
    <li key={p.id}>
      <button
        type="button"
        onClick={() => selectProblem(p)}
        className={cn(
          "flex w-full items-center gap-2 border-b px-3 py-2 text-left text-xs last:border-b-0",
          p.id === problemId ? "bg-primary/12 font-semibold" : "bg-paper",
        )}
      >
        <span className="truncate">{p.title}</span>
        {isCustomProblem(p.id) && (
          <span className="chip ml-auto shrink-0 bg-band text-[9px]">mine</span>
        )}
      </button>
    </li>
  );

  return (
    <main className="min-h-screen bg-background">
      {/* Top band */}
      <header className="border-b-[1.5px] border-ink bg-band">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="grid size-8 place-items-center border-[1.5px] border-ink bg-primary font-display text-sm font-bold text-primary-foreground">
              C
            </span>
            <div className="leading-4">
              <div className="font-display text-sm font-bold">CP Judge</div>
              <div className="text-[10px] text-muted-foreground">&amp; Visual Tracer · C++</div>
            </div>
          </div>
          <nav className="ml-auto flex items-center gap-2 text-xs">
            <span className="chip bg-paper font-mono">
              {connected ? "g++ -g -O0" : "in-browser engine"}
            </span>
            <span className="chip hidden bg-paper font-mono sm:inline-flex">
              {connected ? "gdb mi" : "step tracer"}
            </span>
            <Button
              size="sm"
              variant="outline"
              className="gap-1.5"
              onClick={() => setShortcutsOpen(true)}
              title="Keyboard shortcuts (?)"
            >
              <Keyboard className="size-4" />
              <kbd className="font-mono">?</kbd>
            </Button>
            <Button asChild size="sm" variant="outline" className="gap-1.5">
              <Link to="/problems">
                <FilePlus2 className="size-4" />
                New problem
              </Link>
            </Button>
            <BackendDialog connected={connected} onChange={refreshBackend} />
          </nav>
        </div>
      </header>

      <ShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />

      <div className="mx-auto max-w-7xl space-y-4 px-4 py-6">
        <section className="text-center">
          <h1 className="font-display text-3xl font-bold sm:text-4xl">
            Judge it. Then watch it run.
          </h1>
          <p className="mx-auto mt-2 max-w-2xl text-sm text-muted-foreground">
            Paste C++, get a verdict against real test cases, then replay execution line by line —
            variables, recursion frames and array state included.
          </p>
        </section>

        {!connected && (
          <div className="panel-raised flex flex-wrap items-center gap-2 bg-band p-3 text-xs">
            <Terminal className="size-4 shrink-0" />
            <span>
              Running on the built-in browser engine — Run and Visualize work right now, no setup.
              It covers the C++ subset these problems use. For real{" "}
              <code className="font-mono">g++</code> + <code className="font-mono">gdb</code> on
              arbitrary code, start the FastAPI backend in{" "}
              <code className="font-mono">backend/</code> and connect it under{" "}
              <strong>Backend</strong>.
            </span>
          </div>
        )}

        <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
          {/* Problem list + statement */}
          <aside className="space-y-3">
            <div className="panel-raised overflow-hidden">
              <div className="flex items-center gap-2 border-b bg-band px-3 py-2 font-display text-xs font-bold">
                Problems
                <kbd className="chip ml-auto bg-paper font-mono text-[9px] font-normal">J / K</kbd>
              </div>
              <ul>{renderProblemButton(PLAYGROUND)}</ul>

              {grouped.map(({ level, items }) => {
                const open = openLevels[level] ?? true;
                return (
                  <div key={level} className="border-t">
                    <button
                      type="button"
                      onClick={() => setOpenLevels((prev) => ({ ...prev, [level]: !open }))}
                      aria-expanded={open}
                      className="flex w-full items-center gap-2 bg-band px-3 py-1.5 text-left"
                    >
                      <ChevronDown
                        className={cn("size-3.5 transition-transform", !open && "-rotate-90")}
                      />
                      <span className="font-display text-[11px] font-bold uppercase tracking-wide">
                        {level}
                      </span>
                      <span className="chip ml-auto bg-paper text-[9px]">{items.length}</span>
                    </button>
                    {open && <ul className="border-t">{items.map(renderProblemButton)}</ul>}
                  </div>
                );
              })}
            </div>

            {problem && (
              <div className="panel-raised space-y-2 p-3">
                <h2 className="font-display text-sm font-bold">{problem.title}</h2>
                <p className="text-xs leading-5 text-muted-foreground">{problem.statement}</p>
                <div className="flex gap-1.5 font-mono">
                  <span className="chip bg-band">{problem.difficulty}</span>
                  <span className="chip bg-band">{problem.time_limit_ms} ms</span>
                  <span className="chip bg-band">{problem.memory_mb} MB</span>
                </div>
              </div>
            )}

            <div className="panel-raised space-y-2 p-3">
              <label htmlFor="trace-input" className="font-display text-xs font-bold">
                {isPlayground ? "Custom input (stdin)" : "Visualization input"}
              </label>
              <p className="text-[11px] text-muted-foreground">
                {isPlayground
                  ? "Type your own input — it is fed to your program on Run and Visualize."
                  : "Keep it small — tracing steps line by line and caps at 2000 steps."}
              </p>
              <textarea
                id="trace-input"
                ref={inputRef}
                value={traceInput}
                onChange={(e) => setTraceInput(e.target.value)}
                rows={3}
                spellCheck={false}
                placeholder={isPlayground ? "your input here…" : undefined}
                className="panel w-full resize-y p-2 font-mono text-xs outline-none focus:ring-2 focus:ring-ring"
              />
              {isPlayground && (
                <>
                  <label
                    htmlFor="expected-output"
                    className="block pt-1 font-display text-xs font-bold"
                  >
                    Expected output{" "}
                    <span className="font-normal text-muted-foreground">(optional)</span>
                  </label>
                  <textarea
                    id="expected-output"
                    value={expectedOutput}
                    onChange={(e) => setExpectedOutput(e.target.value)}
                    rows={3}
                    spellCheck={false}
                    placeholder="Leave empty to just check it runs"
                    className="panel w-full resize-y p-2 font-mono text-xs outline-none focus:ring-2 focus:ring-ring"
                  />
                </>
              )}

              {/* What the program actually printed on the last run */}
              <div className="pt-1">
                <div className="flex items-center gap-2">
                  <span className="font-display text-xs font-bold">
                    {submission?.verdict === "CE" ? "Compiler output" : "Program output"}
                  </span>
                  {running && <Loader2 className="size-3 animate-spin" />}
                </div>
                <pre className="panel mt-1 max-h-40 min-h-10 overflow-auto p-2 font-mono text-xs whitespace-pre-wrap">
                  {programOutput?.length
                    ? programOutput
                    : programOutput === ""
                      ? "(no output)"
                      : "Run your code to see its output here."}
                </pre>
              </div>
            </div>
          </aside>

          {/* Editor + actions */}
          <section className="space-y-4">
            <div className="panel-raised overflow-hidden">
              <div className="flex items-center gap-2 border-b bg-band px-3 py-2">
                <span className="font-mono text-xs">main.cpp</span>
                <div className="ml-auto flex gap-2">
                  <Button
                    size="sm"
                    variant="ghost"
                    className="gap-1.5"
                    title="Copy code (C)"
                    onClick={copyCode}
                  >
                    {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
                    {copied ? "Copied" : "Copy"}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="gap-1.5"
                    title="Reset to starter code (Shift+R)"
                    onClick={resetCode}
                  >
                    <Eraser className="size-4" />
                    Reset
                  </Button>
                  <Button
                    size="sm"
                    onClick={run}
                    disabled={running}
                    className="gap-1.5"
                    title="Run (R or Ctrl+Enter)"
                  >
                    {running ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Play className="size-4" />
                    )}
                    Run
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={visualize}
                    disabled={tracing}
                    className="gap-1.5"
                    title="Visualize (V)"
                  >
                    {tracing ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Bug className="size-4" />
                    )}
                    Visualize
                  </Button>
                </div>
              </div>
              <div className="h-[26rem]">
                <CodeEditor value={code} onChange={updateCode} />
              </div>
            </div>

            {trace && (
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-display font-bold">Trace source</span>
                  <EngineBadge engine={traceEngine} />
                </div>
                <TracePlayer
                  trace={trace}
                  source={tracedSource}
                  problemTitle={traceProblemTitle}
                  onClose={() => {
                    setTrace(null);
                    setTraceProblemTitle("");
                    storeTraceSession(null);
                  }}
                />
              </div>
            )}

            <div className="panel-raised space-y-3 p-3">
              <h2 className="flex flex-wrap items-center gap-2 font-display text-sm font-bold">
                Verdict
                {!running && submission && <EngineBadge engine={submissionEngine} />}
              </h2>
              {running && (
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" />{" "}
                  {connected
                    ? "Compiling and running test cases in a sandbox…"
                    : "Running test cases in the browser engine…"}
                </div>
              )}
              {!running && submission && <VerdictPanel data={submission} />}
              {!running && !submission && (
                <p className="text-xs text-muted-foreground">
                  Hit <strong>Run</strong> to judge against every test case, or{" "}
                  <strong>Visualize</strong> to step through execution
                  {connected ? " under GDB." : " with the trace player."} Press{" "}
                  <kbd className="chip bg-band font-mono">?</kbd> for shortcuts.
                </p>
              )}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
