"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { api, engine } from "@/features/judge/api";
import { DRAFTS_KEY, PLAYGROUND, TRACE_SESSION_KEY } from "@/features/judge/constants";
import { BUILTIN_PROBLEMS } from "@/features/judge/problems-data";
import { isTypingTarget } from "@/features/judge/shortcuts";
import type { EngineKind, TraceSession } from "@/features/judge/types";
import { loadDrafts, storeTraceSession } from "@/features/judge/utils";
import { ApiError, getBackendUrl } from "@/services/api";
import { CUSTOM_PROBLEMS_EVENT, loadCustomProblems } from "@/shared/lib/custom-problems";
import { showError, showInfo, showSuccess, showWarning } from "@/shared/lib/notifications";
import type { Problem, SubmissionResponse, TraceResponse } from "@/shared/types/cp";

const DEFAULT_PROBLEM = BUILTIN_PROBLEMS[0]!;

/** Owns judge state, backend/browser execution, persistence, and global shortcuts. */
export function useJudge() {
  const [baseProblems, setBaseProblems] = useState<Problem[]>(BUILTIN_PROBLEMS);
  const [customProblems, setCustomProblems] = useState<Problem[]>([]);
  const [problemId, setProblemId] = useState(DEFAULT_PROBLEM.id);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [code, setCode] = useState(DEFAULT_PROBLEM.starter);
  const [traceInput, setTraceInput] = useState(DEFAULT_PROBLEM.tests?.[0]?.input ?? "");
  const [expectedOutput, setExpectedOutput] = useState("");
  const [submission, setSubmission] = useState<SubmissionResponse | null>(null);
  const [submissionEngine, setSubmissionEngine] = useState<EngineKind>("browser");
  const [trace, setTrace] = useState<TraceResponse | null>(null);
  // Keep the latest trace stdout after closing the player so it does not fall
  // back to output from an older judge run.
  const [traceOutput, setTraceOutput] = useState<string | null>(null);
  const [traceEngine, setTraceEngine] = useState<EngineKind>("browser");
  const [submissionContext, setSubmissionContext] = useState<{
    code: string;
    problem: Problem;
    isPlayground: boolean;
    stdin: string;
  } | null>(null);
  const [traceProblemId, setTraceProblemId] = useState<string | null>(null);
  const [traceStdin, setTraceStdin] = useState<string>();
  const [tracedSource, setTracedSource] = useState("");
  const [traceProblemTitle, setTraceProblemTitle] = useState("");
  const [running, setRunning] = useState(false);
  const [tracing, setTracing] = useState(false);
  const [connected, setConnected] = useState(false);
  const [copied, setCopied] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const backendRefreshId = useRef(0);
  const isPlayground = problemId === PLAYGROUND.id;

  useEffect(() => {
    const savedDrafts = loadDrafts();
    setDrafts(savedDrafts);
    const requestedId = new URLSearchParams(window.location.search).get("problem");
    const initial = BUILTIN_PROBLEMS.find((item) => item.id === requestedId) ?? DEFAULT_PROBLEM;
    setProblemId(initial.id);
    setCode(savedDrafts[initial.id] ?? initial.starter);
    setTraceInput(initial.tests?.[0]?.input ?? "");
  }, []);

  // Read the controlled textarea at request time so Run and Visualize always
  // send exactly what is visible, even immediately after a keystroke.
  const getVisualizationInput = useCallback(
    () => inputRef.current?.value ?? traceInput,
    [traceInput],
  );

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
    () =>
      isPlayground ? PLAYGROUND : (problems.find((item) => item.id === problemId) ?? problems[0]),
    [problems, problemId, isPlayground],
  );

  const programOutput = useMemo(() => {
    if (traceOutput !== null) return traceOutput;
    if (!submission) return null;
    const first = submission.results.find((result) => !result.hidden) ?? submission.results[0];
    if (submission.verdict === "CE") return submission.compiler_output;
    return first?.actual ?? "";
  }, [submission, traceOutput]);

  const updateCode = useCallback(
    (next: string) => {
      setCode(next);
      setDrafts((previous) => {
        const merged = { ...previous, [problemId]: next };
        try {
          window.localStorage.setItem(DRAFTS_KEY, JSON.stringify(merged));
        } catch {
          // Storage full: keep the draft in memory.
        }
        return merged;
      });
    },
    [problemId],
  );

  const refreshBackend = useCallback(async () => {
    const requestId = ++backendRefreshId.current;
    if (!getBackendUrl()) setBaseProblems(BUILTIN_PROBLEMS);

    try {
      await api.health();
      if (requestId !== backendRefreshId.current) return;
      setConnected(true);

      const list = await api.problems();
      if (requestId === backendRefreshId.current && list.length > 0) {
        setBaseProblems(list);
      }
    } catch {
      if (requestId === backendRefreshId.current) setConnected(false);
    }
  }, []);

  useEffect(() => {
    void refreshBackend();
  }, [refreshBackend]);

  useEffect(() => {
    try {
      const requestedId = new URLSearchParams(window.location.search).get("problem");
      if (BUILTIN_PROBLEMS.some((item) => item.id === requestedId)) return;
      const raw = window.sessionStorage.getItem(TRACE_SESSION_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as Partial<TraceSession>;
      if (saved.trace?.steps?.length && typeof saved.source === "string") {
        setTrace(saved.trace as TraceResponse);
        setTracedSource(saved.source);
        setTraceStdin(saved.stdin);
        setTraceEngine(saved.engine ?? "browser");
        setTraceProblemTitle(saved.problemTitle ?? "");
        setTraceProblemId(saved.problemId ?? null);
        setTraceOutput(saved.trace.stdout ?? "");
      }
    } catch {
      // A corrupted session entry simply starts clean.
    }
  }, []);

  const selectProblem = useCallback(
    (nextProblem: Problem) => {
      setProblemId(nextProblem.id);
      setCode(drafts[nextProblem.id] ?? nextProblem.starter);
      setSubmission(null);
      setTrace(null);
      setTraceOutput(null);
      setTraceProblemTitle("");
      storeTraceSession(null);
      setExpectedOutput("");
      if (nextProblem.id === PLAYGROUND.id) {
        setTraceInput("");
        return;
      }
      if (nextProblem.tests?.[0]) setTraceInput(nextProblem.tests[0].input);
      else {
        setTraceInput("");
        api
          .problem(nextProblem.id)
          .then((full) => full.tests?.[0] && setTraceInput(full.tests[0].input))
          .catch(() => undefined);
      }
    },
    [drafts],
  );

  const handleEngineFailure = useCallback(
    (error: unknown, backendSelected: boolean) => {
      console.error("Code execution failed", error);

      // FastAPI responses prove reachability, except when the proxy reports a dead gateway.
      const gatewayUnreachable =
        error instanceof ApiError && (error.status === 502 || error.status === 504);
      if ((backendSelected && !(error instanceof ApiError)) || gatewayUnreachable) {
        setConnected(false);
        showError("Backend unreachable", "Retry for the browser engine while reconnecting.");
        void refreshBackend();
        return;
      }

      if (error instanceof ApiError) {
        if (error.status === 503) {
          showError("Sandbox unavailable", "Start Docker, then try again.");
        } else {
          showError("Backend execution failed", "Try again, or check the backend logs.");
        }
        return;
      }

      showError("Browser execution failed", "Check your code, then try again.");
    },
    [refreshBackend],
  );

  const run = useCallback(async () => {
    if (!problem || running) return;
    setRunning(true);
    setSubmission(null);
    setTraceOutput(null);
    try {
      const stdin = getVisualizationInput();
      if (isPlayground) {
        const expected = expectedOutput;
        const synthetic: Problem = {
          ...PLAYGROUND,
          tests: [{ input: stdin, expected }],
        };
        const { result, engine: used } = await engine.submit(code, synthetic, false);
        if (!expected.trim()) {
          for (const resultItem of result.results) {
            if (resultItem.status === "WA") resultItem.status = "AC";
          }
          if (result.verdict === "WA") result.verdict = "AC";
        }
        setSubmissionContext({ code, problem, isPlayground, stdin });
        setSubmission(result);
        setSubmissionEngine(used);
      } else {
        // Inline tests let arbitrary stdin use the same backend sandbox while
        // retaining the original built-in problem's metadata.
        const synthetic: Problem = {
          ...problem,
          id: `custom-${problem.id}-stdin-run`,
          tests: [{ input: stdin, expected: "" }],
        };
        const { result, engine: used } = await engine.submit(code, synthetic, connected);
        for (const resultItem of result.results) {
          if (resultItem.status === "WA") resultItem.status = "AC";
        }
        if (result.verdict === "WA") result.verdict = "AC";
        setSubmissionContext({ code, problem, isPlayground, stdin });
        setSubmission(result);
        setSubmissionEngine(used);
      }
    } catch (error) {
      handleEngineFailure(error, !isPlayground && connected);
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
    const progressTimer = window.setTimeout(() => {
      showInfo("Still visualizing", "Docker/GDB is collecting execution steps.");
    }, 10_000);
    try {
      const stdin = getVisualizationInput();
      // Playground Run is always browser-side; Playground Visualize uses the backend when connected.
      const { result, engine: used } = await engine.trace(code, stdin, connected);
      if (result.verdict === "CE") {
        setSubmissionContext(problem ? { code, problem, isPlayground, stdin } : null);
        setSubmission({
          verdict: "CE",
          compiler_output: result.compiler_output ?? "",
          results: [],
          ...(result.complexity ? { complexity: result.complexity } : {}),
        });
        setSubmissionEngine(used);
        setTrace(null);
        setTraceOutput(null);
        setTraceProblemTitle("");
        storeTraceSession(null);
        showError("Compile error", "See the verdict panel for details.");
      } else {
        const title = problem?.title ?? "";
        const sharedProblemId = isPlayground ? null : (problem?.id ?? null);
        setTraceProblemId(sharedProblemId);
        setTracedSource(code);
        setTraceStdin(stdin);
        setTrace(result);
        setTraceEngine(used);
        setTraceProblemTitle(title);
        setTraceOutput(result.stdout ?? "");
        storeTraceSession({
          trace: result,
          source: code,
          engine: used,
          problemTitle: title,
          problemId: sharedProblemId,
          stdin,
        });
        if (result.error) showWarning("Trace warning", result.error);
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "TimeoutError") {
        showError(
          "Trace timed out",
          "Try a smaller input or Visualize again; Docker may still be finishing.",
        );
      } else {
        handleEngineFailure(error, connected);
      }
    } finally {
      window.clearTimeout(progressTimer);
      setTracing(false);
    }
  }, [tracing, code, connected, problem, isPlayground, handleEngineFailure, getVisualizationInput]);

  const copyCode = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
      showSuccess("Code copied");
    } catch (error) {
      console.error("Could not copy code", error);
      showError("Copy failed", "Allow clipboard access, then try again.");
    }
  }, [code]);

  const resetCode = useCallback(() => {
    updateCode(problem?.starter ?? "");
    showInfo("Editor reset", "Starter code restored.");
  }, [problem?.starter, updateCode]);

  const closeTrace = useCallback(() => {
    setTrace(null);
    setTraceProblemTitle("");
    storeTraceSession(null);
  }, []);

  useEffect(() => {
    const all = [PLAYGROUND, ...problems];
    const move = (delta: number) => {
      const index = all.findIndex((item) => item.id === problemId);
      const next = all[Math.min(Math.max(index + delta, 0), all.length - 1)];
      if (next && next.id !== problemId) selectProblem(next);
    };

    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
        event.preventDefault();
        void run();
        return;
      }
      if (isTypingTarget(event.target) || event.metaKey || event.ctrlKey || event.altKey) return;

      switch (event.key) {
        case "?":
          event.preventDefault();
          setShortcutsOpen((open) => !open);
          break;
        case "r":
          event.preventDefault();
          void run();
          break;
        case "R":
          event.preventDefault();
          resetCode();
          break;
        case "v":
        case "V":
          event.preventDefault();
          void visualize();
          break;
        case "c":
        case "C":
          event.preventDefault();
          void copyCode();
          break;
        case "e":
        case "E": {
          event.preventDefault();
          const textarea = document.querySelector<HTMLTextAreaElement>(".monaco-editor textarea");
          textarea?.focus();
          break;
        }
        case "i":
        case "I":
          event.preventDefault();
          inputRef.current?.focus();
          break;
        case "p":
        case "P":
          event.preventDefault();
          selectProblem(PLAYGROUND);
          break;
        case "j":
        case "ArrowDown":
          event.preventDefault();
          move(1);
          break;
        case "k":
        case "ArrowUp":
          event.preventDefault();
          move(-1);
          break;
        default:
          break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [problems, problemId, selectProblem, run, visualize, copyCode, resetCode]);

  return {
    baseProblems,
    code,
    connected,
    copied,
    expectedOutput,
    inputRef,
    isPlayground,
    problem,
    problemId,
    problems,
    programOutput,
    running,
    shortcutsOpen,
    submission,
    submissionEngine,
    submissionContext,
    traceProblemId,
    traceStdin,
    trace,
    traceEngine,
    traceInput,
    traceOutput,
    traceProblemTitle,
    tracedSource,
    tracing,
    closeTrace,
    copyCode,
    refreshBackend,
    resetCode,
    run,
    selectProblem,
    setExpectedOutput,
    setShortcutsOpen,
    setTraceInput,
    updateCode,
    visualize,
  };
}
