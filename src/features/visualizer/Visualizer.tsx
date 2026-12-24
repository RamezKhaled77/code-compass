"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Braces,
  ChevronLeft,
  ChevronRight,
  Dices,
  GitBranch,
  ListFilter,
  Pause,
  Play,
  SkipBack,
} from "lucide-react";
import Link from "next/link";

import { FilterButton } from "@/features/learning/FilterButton";
import { Button } from "@/shared/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import {
  algorithms,
  categories,
  defaultEdges,
  defaultValues,
  type Algorithm,
  type AlgorithmId,
} from "./catalog";
import { arraySteps, graphSteps, parseEdges, parseValues, type Edge } from "./engine";
import { ArrayStage, GraphStage } from "./VisualStage";

const labels = ["A", "B", "C", "D", "E", "F", "G", "H"];
const categoryIcons = { Sorting: ListFilter, Searching: Braces, Graphs: GitBranch };
const practiceProblems: Partial<Record<AlgorithmId, string>> = {
  bubble: "bubble-sort",
  binary: "binary-search",
};

export function Visualizer() {
  const [selected, setSelected] = useState<AlgorithmId>("bubble");
  const algorithm = algorithms.find((item) => item.id === selected)!;
  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto max-w-7xl space-y-5 px-3 py-6 sm:px-4">
        <div>
          <p className="font-mono text-xs font-semibold uppercase tracking-widest text-primary">
            Learning lab
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold sm:text-4xl">Algorithm visualizer</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Explore each operation, change the input, and follow the algorithm one step at a time.
          </p>
        </div>
        <div className="grid items-start gap-4 md:grid-cols-[210px_minmax(0,1fr)] lg:grid-cols-[240px_minmax(0,1fr)]">
          <aside className="panel space-y-4 p-3" aria-label="Algorithms">
            {categories.map((category) => {
              const Icon = categoryIcons[category];
              return (
                <section key={category}>
                  <h2 className="mb-2 flex items-center gap-2 px-2 font-display text-sm font-bold">
                    <Icon className="size-4 text-primary" />
                    {category}
                  </h2>
                  <div className="space-y-1">
                    {algorithms
                      .filter((item) => item.category === category)
                      .map((item) => (
                        <FilterButton
                          key={item.id}
                          active={selected === item.id}
                          layoutId="visualizer-algorithm-active"
                          onClick={() => setSelected(item.id)}
                          className="h-auto min-h-9 w-full justify-start px-2.5 py-2 text-left text-sm"
                        >
                          {item.name}
                        </FilterButton>
                      ))}
                  </div>
                </section>
              );
            })}
          </aside>
          <Player key={algorithm.id} algorithm={algorithm} />
        </div>
      </div>
    </main>
  );
}

function Player({ algorithm }: { algorithm: Algorithm }) {
  const isGraph = algorithm.id === "bfs" || algorithm.id === "dfs";
  const initialValues =
    algorithm.id === "binary" ? [...defaultValues].sort((a, b) => a - b) : defaultValues;
  const [values, setValues] = useState(initialValues);
  const [target, setTarget] = useState(54);
  const [edges, setEdges] = useState<Edge[]>(() => parseEdges(defaultEdges, 6));
  const [count, setCount] = useState(6);
  const [start, setStart] = useState(0);
  const [valueDraft, setValueDraft] = useState(initialValues.join(", "));
  const [targetDraft, setTargetDraft] = useState("54");
  const [edgeDraft, setEdgeDraft] = useState(defaultEdges);
  const [countDraft, setCountDraft] = useState("6");
  const [startDraft, setStartDraft] = useState("0");
  const [error, setError] = useState("");
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);

  const steps = useMemo(() => {
    const id = algorithm.id;
    return id === "bfs" || id === "dfs"
      ? graphSteps(id, count, edges, start)
      : arraySteps(id, values, target);
  }, [algorithm.id, count, edges, start, values, target]);
  const step = steps[index]!;
  const last = steps.length - 1;

  useEffect(() => {
    if (!playing || index >= last) return;
    const timer = window.setTimeout(() => {
      setIndex(index + 1);
      if (index + 1 >= last) setPlaying(false);
    }, 850 / speed);
    return () => window.clearTimeout(timer);
  }, [playing, speed, last, index]);

  function seek(next: number) {
    setPlaying(false);
    setIndex(Math.max(0, Math.min(last, next)));
  }

  function applyInput() {
    try {
      if (isGraph) {
        const nextCount = Number(countDraft);
        const nextStart = Number(startDraft);
        if (nextStart >= nextCount) throw new Error("Choose a start vertex in the selected range.");
        const nextEdges = parseEdges(edgeDraft, nextCount);
        setCount(nextCount);
        setStart(nextStart);
        setEdges(nextEdges);
      } else {
        const nextValues = parseValues(valueDraft);
        if (
          algorithm.id === "binary" &&
          nextValues.some((v, i) => i > 0 && v < nextValues[i - 1]!)
        ) {
          throw new Error("Binary search requires values in ascending order.");
        }
        const nextTarget = Number(targetDraft);
        if (
          !/^-?\d+$/.test(targetDraft.trim()) ||
          !Number.isSafeInteger(nextTarget) ||
          Math.abs(nextTarget) > 999
        ) {
          throw new Error("Enter an integer target between −999 and 999.");
        }
        setValues(nextValues);
        setTarget(nextTarget);
      }
      setError("");
      setPlaying(false);
      setIndex(0);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Invalid input.");
    }
  }

  function randomize() {
    const next = Array.from({ length: 8 }, () => Math.floor(Math.random() * 90) + 10);
    if (algorithm.id === "binary") next.sort((a, b) => a - b);
    setValues(next);
    setValueDraft(next.join(", "));
    setError("");
    setPlaying(false);
    setIndex(0);
  }

  return (
    <div className="min-w-0 space-y-4">
      <section className="panel-raised overflow-hidden">
        <div className="border-b-[1.5px] border-ink bg-band px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-xl font-bold">{algorithm.name}</h2>
            <span className="chip bg-paper">{algorithm.category}</span>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{algorithm.description}</p>
        </div>
        <div className="space-y-4 p-4">
          <div className="rounded-md border border-ink/30 bg-background px-2 sm:px-4">
            {step.kind === "array" ? (
              <ArrayStage step={step} />
            ) : (
              <GraphStage
                step={step}
                count={count}
                edges={edges}
                traversal={algorithm.id === "bfs" ? "bfs" : "dfs"}
              />
            )}
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            {(step.kind === "array"
              ? [
                  ["bg-info", "Value"],
                  ["bg-primary", "Active"],
                  ["bg-ok", "Settled"],
                ]
              : [
                  ["bg-paper", "Unseen"],
                  ["bg-info", "Frontier"],
                  ["bg-primary", "Current"],
                  ["bg-ok", "Visited"],
                ]
            ).map(([color, label]) => (
              <span key={label} className="flex items-center gap-1.5">
                <i className={`size-3 rounded-sm border border-ink ${color}`} />
                {label}
              </span>
            ))}
          </div>
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="outline" onClick={() => seek(0)} aria-label="Restart">
                <SkipBack className="size-4" />
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={index === 0}
                onClick={() => seek(index - 1)}
                aria-label="Previous step"
              >
                <ChevronLeft className="size-4" />
              </Button>
              <Button
                size="sm"
                className="gap-1.5"
                onClick={() => {
                  if (index === last) setIndex(0);
                  setPlaying(!playing);
                }}
              >
                {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
                {playing ? "Pause" : "Play"}
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={index === last}
                onClick={() => seek(index + 1)}
                aria-label="Next step"
              >
                <ChevronRight className="size-4" />
              </Button>
              <label className="ml-auto flex items-center gap-2 text-xs font-semibold">
                Speed
                <Select value={String(speed)} onValueChange={(value) => setSpeed(Number(value))}>
                  <SelectTrigger
                    aria-label="Playback speed"
                    className="h-8 w-20 border-ink bg-paper px-2 font-mono text-xs shadow-none"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[0.5, 1, 2, 4].map((value) => (
                      <SelectItem key={value} value={String(value)} className="font-mono text-xs">
                        {value}×
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </label>
            </div>
            <input
              aria-label="Playback position"
              type="range"
              min={0}
              max={last}
              value={index}
              onChange={(e) => seek(Number(e.target.value))}
              className="w-full accent-primary"
            />
            <div className="flex justify-between font-mono text-xs text-muted-foreground">
              <span>
                Step {index + 1} / {steps.length}
              </span>
              <span>
                {step.kind === "graph"
                  ? `Checks ${step.comparisons} · Visited ${step.writes}`
                  : `Comparisons ${step.comparisons} · Writes ${step.writes}`}
              </span>
            </div>
          </div>
          <div className="rounded-md border border-ink bg-highlight/35 p-3" aria-live="polite">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Current step
            </p>
            <p className="mt-1 text-sm font-medium">{step.explanation}</p>
          </div>
        </div>
      </section>
      <section className="panel space-y-3 p-4">
        <h2 className="font-display text-lg font-bold">Input</h2>
        {isGraph ? (
          <>
            <div className="flex flex-wrap gap-3">
              <label className="space-y-1 text-xs font-semibold">
                Vertices
                <Select
                  value={countDraft}
                  onValueChange={(value) => {
                    setCountDraft(value);
                    setStartDraft("0");
                  }}
                >
                  <SelectTrigger className="w-24 border-ink bg-paper shadow-none">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[2, 3, 4, 5, 6, 7, 8].map((value) => (
                      <SelectItem key={value} value={String(value)}>
                        {value}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </label>
              <label className="space-y-1 text-xs font-semibold">
                Start
                <Select value={startDraft} onValueChange={setStartDraft}>
                  <SelectTrigger className="w-24 border-ink bg-paper shadow-none">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {labels.slice(0, Number(countDraft)).map((label, index) => (
                      <SelectItem key={label} value={String(index)}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </label>
            </div>
            <label className="block space-y-1 text-xs font-semibold">
              Undirected edges
              <input
                className="block w-full rounded border border-ink bg-paper px-3 py-2 font-mono text-sm"
                value={edgeDraft}
                onChange={(e) => setEdgeDraft(e.target.value)}
              />
            </label>
            <p className="text-xs text-muted-foreground">
              Separate edges with commas, for example A-B, B-C. Isolated vertices are allowed.
            </p>
          </>
        ) : (
          <>
            <label className="block space-y-1 text-xs font-semibold">
              Array values
              <input
                className="block w-full rounded border border-ink bg-paper px-3 py-2 font-mono text-sm"
                value={valueDraft}
                onChange={(e) => setValueDraft(e.target.value)}
              />
            </label>
            <p className="text-xs text-muted-foreground">
              Enter 2–12 integers between −999 and 999.
              {algorithm.id === "binary" && " Keep them in ascending order."}
            </p>
            {algorithm.category === "Searching" && (
              <label className="block space-y-1 text-xs font-semibold">
                Target
                <input
                  className="block w-28 rounded border border-ink bg-paper px-3 py-2 font-mono text-sm"
                  value={targetDraft}
                  onChange={(e) => setTargetDraft(e.target.value)}
                />
              </label>
            )}
          </>
        )}
        {error && (
          <p role="alert" className="text-sm font-semibold text-primary">
            {error}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={applyInput}>
            Apply input
          </Button>
          {!isGraph && (
            <Button size="sm" variant="outline" className="gap-1.5" onClick={randomize}>
              <Dices className="size-4" /> Randomize
            </Button>
          )}
        </div>
      </section>
      <section className="panel overflow-hidden">
        <div className="border-b-[1.5px] border-ink bg-band px-4 py-3">
          <h2 className="font-display text-lg font-bold">Algorithm notes</h2>
          <div className="mt-2 flex flex-wrap gap-2 font-mono text-xs">
            <span className="chip bg-paper">Time {algorithm.time}</span>
            <span className="chip bg-paper">Space {algorithm.space}</span>
          </div>
          {practiceProblems[algorithm.id] && (
            <Button asChild size="sm" variant="outline" className="mt-3">
              <Link href={`/judge?problem=${practiceProblems[algorithm.id]}`}>
                Practice in judge
              </Link>
            </Button>
          )}
        </div>
        <div className="p-3">
          <h3 className="mb-2 px-1 text-sm font-bold">Pseudocode</h3>
          <ol className="overflow-x-auto rounded-md border border-ink/25 bg-background py-2 font-mono text-xs">
            {algorithm.pseudocode.map((line, i) => (
              <li
                key={i}
                className={`flex gap-3 whitespace-pre px-3 py-1 ${step.line === i ? "bg-highlight font-semibold" : ""}`}
              >
                <span className="w-4 shrink-0 text-right text-muted-foreground">{i + 1}</span>
                {line}
              </li>
            ))}
          </ol>
        </div>
      </section>
    </div>
  );
}
