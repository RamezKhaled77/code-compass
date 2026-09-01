import { createFileRoute } from "@tanstack/react-router";
import { Bug, Eraser, Loader2, Play, Terminal } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { BackendDialog } from "@/components/cp/BackendDialog";
import { CodeEditor } from "@/components/cp/CodeEditor";
import { TracePlayer } from "@/components/cp/TracePlayer";
import { VerdictPanel } from "@/components/cp/VerdictPanel";
import { Button } from "@/components/ui/button";
import { api, engine, getBackendUrl } from "@/lib/cp-api";
import { BUILTIN_PROBLEMS } from "@/lib/problems-data";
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

function loadDrafts(): Record<string, string> {
  try {
    return JSON.parse(window.localStorage.getItem(DRAFTS_KEY) ?? "{}") as Record<string, string>;
  } catch {
    return {};
  }
}

function JudgePage() {
  const [problems, setProblems] = useState<Problem[]>(BUILTIN_PROBLEMS);
  const [problemId, setProblemId] = useState(BUILTIN_PROBLEMS[0]!.id);
  const [drafts, setDrafts] = useState<Record<string, string>>(loadDrafts);
  const [code, setCode] = useState(() => loadDrafts()[BUILTIN_PROBLEMS[0]!.id] ?? BUILTIN_PROBLEMS[0]!.starter);
  const [traceInput, setTraceInput] = useState(BUILTIN_PROBLEMS[0]!.tests?.[0]?.input ?? "");
  const [expectedOutput, setExpectedOutput] = useState("");
  const [submission, setSubmission] = useState<SubmissionResponse | null>(null);
  const [trace, setTrace] = useState<TraceResponse | null>(null);
  const [tracedSource, setTracedSource] = useState("");
  const [running, setRunning] = useState(false);
  const [tracing, setTracing] = useState(false);
  const [connected, setConnected] = useState(false);

  const isPlayground = problemId === PLAYGROUND.id;

  const problem = useMemo(
    () => (isPlayground ? PLAYGROUND : (problems.find((p) => p.id === problemId) ?? problems[0])),
    [problems, problemId, isPlayground],
  );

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

  const selectProblem = (p: Problem) => {
    setProblemId(p.id);
    setCode(drafts[p.id] ?? p.starter);
    setSubmission(null);
    setTrace(null);
    if (p.id === PLAYGROUND.id) {
      setTraceInput((prev) => prev || "5");
      return;
    }
    if (p.tests?.[0]) setTraceInput(p.tests[0].input);
    else {
      api
        .problem(p.id)
        .then((full) => full.tests?.[0] && setTraceInput(full.tests[0].input))
        .catch(() => undefined);
    }
  };

  const run = async () => {
    if (!problem) return;
    setRunning(true);
    setSubmission(null);
    try {
      if (isPlayground) {
        // Custom code: one test from the user's own input. The browser engine
        // always handles this — the backend only judges built-in problem ids.
        const expected = expectedOutput;
        const synthetic: Problem = {
          ...PLAYGROUND,
          tests: [{ input: traceInput, expected }],
        };
        const { result } = await engine.submit(code, synthetic, false);
        // No expected output given → the goal is "does it run", so WA becomes AC.
        if (!expected.trim()) {
          for (const r of result.results) {
            if (r.status === "WA") r.status = "AC";
          }
          if (result.verdict === "WA") result.verdict = "AC";
        }
        setSubmission(result);
      } else {
        const { result } = await engine.submit(code, problem, connected);
        setSubmission(result);
      }
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setRunning(false);
    }
  };

  const visualize = async () => {
    setTracing(true);
    try {
      const { result } = await engine.trace(code, traceInput, connected);
      if (result.verdict === "CE") {
        setSubmission({
          verdict: "CE",
          compiler_output: result.compiler_output ?? "",
          results: [],
        });
        setTrace(null);
        toast.error("Compile error — see the verdict panel");
      } else {
        setTracedSource(code);
        setTrace(result);
        if (result.error) toast.warning(result.error);
      }
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setTracing(false);
    }
  };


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
              <div className="text-[10px] text-muted-foreground">
                &amp; Visual Tracer · C++
              </div>
            </div>
          </div>
          <nav className="ml-auto flex items-center gap-2 text-xs">
            <span className="chip bg-paper font-mono">
              {connected ? "g++ -g -O0" : "in-browser engine"}
            </span>
            <span className="chip hidden bg-paper font-mono sm:inline-flex">
              {connected ? "gdb mi" : "step tracer"}
            </span>
            <BackendDialog connected={connected} onChange={refreshBackend} />
          </nav>
        </div>
      </header>

      <div className="mx-auto max-w-7xl space-y-4 px-4 py-6">
        <section className="text-center">
          <h1 className="font-display text-3xl font-bold sm:text-4xl">
            Judge it. Then watch it run.
          </h1>
          <p className="mx-auto mt-2 max-w-2xl text-sm text-muted-foreground">
            Paste C++, get a verdict against real test cases, then replay execution
            line by line — variables, recursion frames and array state included.
          </p>
        </section>

        {!connected && (
          <div className="panel-raised flex flex-wrap items-center gap-2 bg-band p-3 text-xs">
            <Terminal className="size-4 shrink-0" />
            <span>
              Running on the built-in browser engine — Run and Visualize work right
              now, no setup. It covers the C++ subset these problems use. For real{" "}
              <code className="font-mono">g++</code> +{" "}
              <code className="font-mono">gdb</code> on arbitrary code, start the
              FastAPI backend in <code className="font-mono">backend/</code> and
              connect it under <strong>Backend</strong>.
            </span>
          </div>
        )}


        <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
          {/* Problem list + statement */}
          <aside className="space-y-3">
            <div className="panel-raised overflow-hidden">
              <div className="border-b bg-band px-3 py-2 font-display text-xs font-bold">
                Problems
              </div>
              <ul>
                {[PLAYGROUND, ...problems].map((p) => (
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
                      <span className="chip ml-auto bg-band text-[9px]">
                        {p.difficulty}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {problem && (
              <div className="panel-raised space-y-2 p-3">
                <h2 className="font-display text-sm font-bold">{problem.title}</h2>
                <p className="text-xs leading-5 text-muted-foreground">
                  {problem.statement}
                </p>
                <div className="flex gap-1.5 font-mono">
                  <span className="chip bg-band">{problem.time_limit_ms} ms</span>
                  <span className="chip bg-band">{problem.memory_mb} MB</span>
                </div>
              </div>
            )}

            <div className="panel-raised space-y-2 p-3">
              <label
                htmlFor="trace-input"
                className="font-display text-xs font-bold"
              >
                {isPlayground ? "Custom input (stdin)" : "Visualization input"}
              </label>
              <p className="text-[11px] text-muted-foreground">
                {isPlayground
                  ? "Fed to your program on Run and Visualize."
                  : "Keep it small — tracing steps line by line and caps at 2000 steps."}
              </p>
              <textarea
                id="trace-input"
                value={traceInput}
                onChange={(e) => setTraceInput(e.target.value)}
                rows={3}
                spellCheck={false}
                className="panel w-full resize-y p-2 font-mono text-xs outline-none focus:ring-2 focus:ring-ring"
              />
              {isPlayground && (
                <>
                  <label
                    htmlFor="expected-output"
                    className="block pt-1 font-display text-xs font-bold"
                  >
                    Expected output <span className="font-normal text-muted-foreground">(optional)</span>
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
                    title="Reset to starter code"
                    onClick={() => {
                      updateCode(problem?.starter ?? "");
                      toast.message("Editor reset to starter code");
                    }}
                  >
                    <Eraser className="size-4" />
                    Reset
                  </Button>
                  <Button size="sm" onClick={run} disabled={running} className="gap-1.5">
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
              <TracePlayer
                trace={trace}
                source={tracedSource}
                onClose={() => setTrace(null)}
              />
            )}

            <div className="panel-raised space-y-3 p-3">
              <h2 className="font-display text-sm font-bold">Verdict</h2>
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
                  {connected ? " under GDB." : " with the trace player."}
                </p>

              )}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
