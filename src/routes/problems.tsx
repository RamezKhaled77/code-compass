import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Download, Plus, Save, Trash2, Upload } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { CodeEditor } from "@/components/cp/CodeEditor";
import { Button } from "@/components/ui/button";
import {
  DEFAULT_STARTER,
  deleteCustomProblem,
  exportCustomProblems,
  importCustomProblems,
  loadCustomProblems,
  newCustomId,
  saveCustomProblem,
} from "@/lib/custom-problems";
import { cn } from "@/lib/utils";
import type { Problem, TestCase } from "@/lib/cp-types";

export const Route = createFileRoute("/problems")({
  head: () => ({
    meta: [
      { title: "Create C++ Problems & Test Cases — CP Judge" },
      {
        name: "description",
        content:
          "Author your own competitive programming problems: statement, difficulty, limits, starter code and as many stdin/expected test cases as you need.",
      },
      { property: "og:title", content: "Create your own C++ problems" },
      {
        property: "og:description",
        content:
          "Add problems with custom test cases to CP Judge and solve them with the judge and visual tracer.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ProblemAuthorPage,
});

const LEVELS = ["Easy", "Medium", "Hard"] as const;

// Mirror of the backend's custom-problem caps (backend/app/main.py), so users
// see the limits up front instead of discovering them via a rejected run.
const MAX_TESTS = 10;
const MAX_FIELD_CHARS = 1000;
const MIN_TIME_MS = 100;
const MAX_TIME_MS = 15_000;
const MIN_MEMORY_MB = 32;
const MAX_MEMORY_MB = 2048;

function FieldCount({ length }: { length: number }) {
  if (length <= MAX_FIELD_CHARS - 200) return null;
  return (
    <span
      className={cn(
        "chip text-[9px]",
        length > MAX_FIELD_CHARS ? "bg-warn text-warn-foreground" : "bg-paper",
      )}
    >
      {length}/{MAX_FIELD_CHARS}
    </span>
  );
}

function emptyProblem(): Problem {
  return {
    id: newCustomId(),
    title: "",
    difficulty: "Easy",
    statement: "",
    starter: DEFAULT_STARTER,
    time_limit_ms: 2000,
    memory_mb: 256,
    tests: [{ input: "", expected: "" }],
  };
}

function ProblemAuthorPage() {
  const [list, setList] = useState<Problem[]>([]);
  const [draft, setDraft] = useState<Problem>(emptyProblem);
  const [dirty, setDirty] = useState(false);

  useEffect(() => setList(loadCustomProblems()), []);

  const patch = (p: Partial<Problem>) => {
    setDraft((prev) => ({ ...prev, ...p }));
    setDirty(true);
  };

  const patchTest = (i: number, t: Partial<TestCase>) => {
    setDraft((prev) => {
      const tests = [...(prev.tests ?? [])];
      tests[i] = { ...tests[i]!, ...t };
      return { ...prev, tests };
    });
    setDirty(true);
  };

  const addTest = () => {
    if ((draft.tests?.length ?? 0) >= MAX_TESTS) {
      toast.error(`At most ${MAX_TESTS} test cases per problem.`);
      return;
    }
    patch({ tests: [...(draft.tests ?? []), { input: "", expected: "" }] });
  };

  const removeTest = (i: number) => patch({ tests: (draft.tests ?? []).filter((_, j) => j !== i) });

  const save = () => {
    if (!draft.title.trim()) {
      toast.error("Give the problem a title first");
      return;
    }
    const tests = (draft.tests ?? []).filter((t) => t.input !== "" || t.expected !== "");
    if (tests.length === 0) {
      toast.error("Add at least one test case");
      return;
    }
    if (tests.length > MAX_TESTS) {
      toast.error(`At most ${MAX_TESTS} test cases per problem (you have ${tests.length}).`);
      return;
    }
    const tooLong = tests.findIndex(
      (t) => t.input.length > MAX_FIELD_CHARS || t.expected.length > MAX_FIELD_CHARS,
    );
    if (tooLong !== -1) {
      toast.error(`Test #${tooLong + 1} exceeds the ${MAX_FIELD_CHARS}-character limit per field.`);
      return;
    }
    if (draft.time_limit_ms < MIN_TIME_MS || draft.time_limit_ms > MAX_TIME_MS) {
      toast.error(`Time limit must be between ${MIN_TIME_MS} and ${MAX_TIME_MS} ms.`);
      return;
    }
    if (draft.memory_mb < MIN_MEMORY_MB || draft.memory_mb > MAX_MEMORY_MB) {
      toast.error(`Memory limit must be between ${MIN_MEMORY_MB} and ${MAX_MEMORY_MB} MB.`);
      return;
    }
    setList(saveCustomProblem({ ...draft, title: draft.title.trim(), tests }));
    setDirty(false);
    toast.success(`Saved “${draft.title.trim()}”`);
  };

  const remove = (id: string) => {
    setList(deleteCustomProblem(id));
    if (draft.id === id) setDraft(emptyProblem());
    toast.message("Problem deleted");
  };

  const exportAll = () => {
    const blob = new Blob([exportCustomProblems()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "cp-judge-problems.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const importFile = (file: File) => {
    void file.text().then((text) => {
      try {
        const n = importCustomProblems(text);
        setList(loadCustomProblems());
        toast.success(`Imported ${n} problem${n === 1 ? "" : "s"}`);
      } catch (err) {
        toast.error((err as Error).message);
      }
    });
  };

  return (
    <main className="min-h-screen bg-background">
      <header className="border-b-[1.5px] border-ink bg-band">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3">
          <Link to="/" className="flex items-center gap-2 text-xs font-semibold">
            <ArrowLeft className="size-4" />
            Back to judge
          </Link>
          <div className="ml-auto flex items-center gap-2">
            <label className="cursor-pointer">
              <input
                type="file"
                accept="application/json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) importFile(f);
                  e.target.value = "";
                }}
              />
              <span className="chip bg-paper inline-flex items-center gap-1.5">
                <Upload className="size-3.5" /> Import
              </span>
            </label>
            <Button size="sm" variant="outline" className="gap-1.5" onClick={exportAll}>
              <Download className="size-4" /> Export
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl space-y-4 px-4 py-6">
        <section>
          <h1 className="font-display text-3xl font-bold">Create your own problems</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Write a statement, set limits, add as many stdin / expected-output test cases as you
            want. Saved problems appear in the judge sidebar under their difficulty and work with
            both Run and Visualize.
          </p>
        </section>

        <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
          {/* Saved problems */}
          <aside className="panel-raised overflow-hidden self-start">
            <div className="flex items-center gap-2 border-b bg-band px-3 py-2 font-display text-xs font-bold">
              My problems
              <span className="chip ml-auto bg-paper text-[9px]">{list.length}</span>
            </div>
            <ul>
              {list.map((p) => (
                <li key={p.id} className="flex items-center border-b last:border-b-0">
                  <button
                    type="button"
                    onClick={() => {
                      setDraft(p);
                      setDirty(false);
                    }}
                    className={cn(
                      "flex-1 truncate px-3 py-2 text-left text-xs",
                      p.id === draft.id && "bg-primary/12 font-semibold",
                    )}
                  >
                    {p.title}
                    <span className="ml-1 text-[10px] text-muted-foreground">· {p.difficulty}</span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${p.title}`}
                    onClick={() => remove(p.id)}
                    className="px-2 py-2 text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </li>
              ))}
              {list.length === 0 && (
                <li className="px-3 py-4 text-xs text-muted-foreground">
                  Nothing yet — fill the form and save.
                </li>
              )}
            </ul>
            <div className="border-t p-2">
              <Button
                size="sm"
                variant="outline"
                className="w-full gap-1.5"
                onClick={() => {
                  setDraft(emptyProblem());
                  setDirty(false);
                }}
              >
                <Plus className="size-4" /> New problem
              </Button>
            </div>
          </aside>

          {/* Editor form */}
          <section className="space-y-4">
            <div className="panel-raised space-y-3 p-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label htmlFor="p-title" className="font-display text-xs font-bold">
                    Title
                  </label>
                  <input
                    id="p-title"
                    value={draft.title}
                    onChange={(e) => patch({ title: e.target.value })}
                    placeholder="e.g. Count vowels"
                    className="panel w-full p-2 text-xs outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
                <div className="space-y-1">
                  <span className="block font-display text-xs font-bold">Difficulty</span>
                  <div className="flex gap-1.5">
                    {LEVELS.map((level) => (
                      <button
                        key={level}
                        type="button"
                        onClick={() => patch({ difficulty: level })}
                        className={cn(
                          "chip",
                          draft.difficulty === level
                            ? "bg-primary text-primary-foreground"
                            : "bg-paper",
                        )}
                      >
                        {level}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="p-statement" className="font-display text-xs font-bold">
                  Statement
                </label>
                <textarea
                  id="p-statement"
                  value={draft.statement}
                  onChange={(e) => patch({ statement: e.target.value })}
                  rows={3}
                  placeholder="Describe the input format and what to print."
                  className="panel w-full resize-y p-2 text-xs outline-none focus:ring-2 focus:ring-ring"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label htmlFor="p-time" className="font-display text-xs font-bold">
                    Time limit (ms)
                  </label>
                  <input
                    id="p-time"
                    type="number"
                    min={MIN_TIME_MS}
                    max={MAX_TIME_MS}
                    step={100}
                    value={draft.time_limit_ms}
                    onChange={(e) => patch({ time_limit_ms: Number(e.target.value) || 2000 })}
                    className="panel w-full p-2 font-mono text-xs outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="p-mem" className="font-display text-xs font-bold">
                    Memory limit (MB)
                  </label>
                  <input
                    id="p-mem"
                    type="number"
                    min={MIN_MEMORY_MB}
                    max={MAX_MEMORY_MB}
                    step={16}
                    value={draft.memory_mb}
                    onChange={(e) => patch({ memory_mb: Number(e.target.value) || 256 })}
                    className="panel w-full p-2 font-mono text-xs outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
              </div>
            </div>

            {/* Test cases */}
            <div className="panel-raised overflow-hidden">
              <div className="flex items-center gap-2 border-b bg-band px-3 py-2 font-display text-xs font-bold">
                Test cases
                <span className="chip ml-auto bg-paper text-[9px]">
                  {(draft.tests ?? []).length}/{MAX_TESTS}
                </span>
              </div>
              <p className="border-b bg-muted/60 px-3 py-1.5 text-[11px] text-muted-foreground">
                Up to {MAX_TESTS} test cases, each stdin/expected field ≤ {MAX_FIELD_CHARS}{" "}
                characters. Time limit {MIN_TIME_MS}–{MAX_TIME_MS} ms, memory {MIN_MEMORY_MB}–
                {MAX_MEMORY_MB} MB — the backend enforces the same limits again on Run.
              </p>
              <div className="space-y-3 p-3">
                {(draft.tests ?? []).map((t, i) => (
                  <div key={i} className="panel space-y-2 p-2">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-display font-bold">Test #{i + 1}</span>
                      <label className="ml-auto flex items-center gap-1.5 text-[11px] text-muted-foreground">
                        <input
                          type="checkbox"
                          checked={Boolean(t.hidden)}
                          onChange={(e) => patchTest(i, { hidden: e.target.checked })}
                        />
                        hidden
                      </label>
                      <button
                        type="button"
                        aria-label={`Remove test ${i + 1}`}
                        onClick={() => removeTest(i)}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <div className="space-y-1">
                        <textarea
                          aria-label={`Test ${i + 1} input`}
                          value={t.input}
                          onChange={(e) => patchTest(i, { input: e.target.value })}
                          rows={3}
                          spellCheck={false}
                          placeholder="stdin"
                          className="panel w-full resize-y bg-paper p-2 font-mono text-xs outline-none focus:ring-2 focus:ring-ring"
                        />
                        <div className="flex justify-end">
                          <FieldCount length={t.input.length} />
                        </div>
                      </div>
                      <div className="space-y-1">
                        <textarea
                          aria-label={`Test ${i + 1} expected output`}
                          value={t.expected}
                          onChange={(e) => patchTest(i, { expected: e.target.value })}
                          rows={3}
                          spellCheck={false}
                          placeholder="expected stdout"
                          className="panel w-full resize-y bg-paper p-2 font-mono text-xs outline-none focus:ring-2 focus:ring-ring"
                        />
                        <div className="flex justify-end">
                          <FieldCount length={t.expected.length} />
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
                <Button size="sm" variant="outline" className="gap-1.5" onClick={addTest}>
                  <Plus className="size-4" /> Add test case
                </Button>
              </div>
            </div>

            {/* Starter code */}
            <div className="panel-raised overflow-hidden">
              <div className="flex items-center gap-2 border-b bg-band px-3 py-2 font-display text-xs font-bold">
                Starter code
                <span className="ml-auto font-mono text-[10px] font-normal text-muted-foreground">
                  main.cpp
                </span>
              </div>
              <div className="h-[320px]">
                <CodeEditor value={draft.starter} onChange={(v) => patch({ starter: v })} />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button className="gap-1.5" onClick={save}>
                <Save className="size-4" /> Save problem
              </Button>
              {dirty && <span className="text-xs text-muted-foreground">Unsaved changes</span>}
              <Link to="/" className="ml-auto text-xs font-semibold underline">
                Go solve it →
              </Link>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
