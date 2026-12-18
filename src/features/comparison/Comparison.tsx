"use client";

import { useMemo, useState } from "react";

import { GraphCanvas } from "@/features/graph-lab/GraphCanvas";
import {
  compatible,
  graphAlgorithmIds,
  graphAlgorithms,
  graphFrames,
  graphPreset,
  vertexLabel,
  type Graph,
  type GraphAlgorithm,
  type GraphFrame,
} from "@/features/graph-lab/model";
import { FilterButton } from "@/features/learning/FilterButton";
import { Playback } from "@/features/learning/Playback";
import { usePlayback } from "@/features/learning/usePlayback";
import { algorithms, defaultValues, type AlgorithmId } from "@/features/visualizer/catalog";
import { arraySteps, parseValues, type ArrayStep } from "@/features/visualizer/engine";
import { ArrayStage } from "@/features/visualizer/VisualStage";
import { Button } from "@/shared/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";

type ArrayId = Exclude<AlgorithmId, "bfs" | "dfs">;
type Mode = "Sorting" | "Searching" | "Graphs";
type GraphPreset = "simple" | "weighted" | "dag";
const field = "rounded border border-ink bg-paper px-3 py-2 text-sm";

export function Comparison() {
  const [mode, setMode] = useState<Mode>("Sorting");
  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto max-w-7xl space-y-5 px-3 py-6 sm:px-4">
        <div>
          <p className="font-mono text-xs font-semibold uppercase tracking-widest text-primary">
            Learning lab
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold sm:text-4xl">Algorithm Comparison</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Run two algorithms on the same input and inspect their steps together.
          </p>
        </div>
        <div className="flex flex-wrap gap-2" aria-label="Comparison category">
          {(["Sorting", "Searching", "Graphs"] as const).map((item) => (
            <FilterButton
              key={item}
              active={mode === item}
              layoutId="comparison-category-active"
              onClick={() => setMode(item)}
            >
              {item}
            </FilterButton>
          ))}
        </div>
        {mode === "Graphs" ? <GraphComparison /> : <ArrayComparison key={mode} mode={mode} />}
      </div>
    </main>
  );
}

function ArrayComparison({ mode }: { mode: "Sorting" | "Searching" }) {
  const options = algorithms.filter((a) => a.category === mode);
  const [left, setLeft] = useState<ArrayId>(mode === "Sorting" ? "bubble" : "linear");
  const [right, setRight] = useState<ArrayId>(mode === "Sorting" ? "merge" : "binary");
  const [values, setValues] = useState(() =>
    mode === "Searching" ? [...defaultValues].sort((a, b) => a - b) : [...defaultValues],
  );
  const [draft, setDraft] = useState(values.join(", "));
  const [target, setTarget] = useState(54);
  const [targetDraft, setTargetDraft] = useState("54");
  const [error, setError] = useState("");
  const leftSteps = useMemo(() => arraySteps(left, values, target), [left, values, target]);
  const rightSteps = useMemo(() => arraySteps(right, values, target), [right, values, target]);
  const player = usePlayback(Math.max(leftSteps.length, rightSteps.length));
  function choose(side: "left" | "right", id: ArrayId) {
    if (id === "binary" && values.some((v, i) => i > 0 && v < values[i - 1]!)) {
      const sorted = [...values].sort((a, b) => a - b);
      setValues(sorted);
      setDraft(sorted.join(", "));
      setError("Input was sorted for binary search.");
    } else setError("");
    if (side === "left") setLeft(id);
    else setRight(id);
    player.reset();
  }
  function apply() {
    try {
      const next = parseValues(draft);
      if (
        (left === "binary" || right === "binary") &&
        next.some((v, i) => i > 0 && v < next[i - 1]!)
      ) {
        throw new Error("Binary search requires ascending input.");
      }
      const n = Number(targetDraft);
      if (
        mode === "Searching" &&
        (!/^-?\d+$/.test(targetDraft.trim()) || !Number.isSafeInteger(n) || Math.abs(n) > 999)
      )
        throw new Error("Enter a target from −999 to 999.");
      setValues(next);
      setTarget(n);
      setError("");
      player.reset();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Invalid input.");
    }
  }
  return (
    <>
      <section className="panel space-y-3 p-4">
        <h2 className="font-display text-lg font-bold">Shared input</h2>
        <div className="flex flex-wrap items-end gap-3">
          <label className="min-w-48 flex-1 space-y-1 text-xs font-semibold">
            Array values
            <input
              className={field + " block w-full font-mono"}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
          </label>
          {mode === "Searching" && (
            <label className="space-y-1 text-xs font-semibold">
              Target
              <input
                className={field + " block w-24 font-mono"}
                value={targetDraft}
                onChange={(e) => setTargetDraft(e.target.value)}
              />
            </label>
          )}
          <Button size="sm" onClick={apply}>
            Apply input
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          Use 2–12 integers from −999 to 999. Binary search requires ascending order.
        </p>
        {error && (
          <p role="status" className="text-sm font-semibold text-primary">
            {error}
          </p>
        )}
      </section>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        {(["left", "right"] as const).map((side) => {
          const id = side === "left" ? left : right;
          const steps = side === "left" ? leftSteps : rightSteps;
          const index = Math.min(player.index, steps.length - 1);
          const step = steps[index]!;
          const info = algorithms.find((a) => a.id === id)!;
          return (
            <section key={side} className="panel-raised overflow-hidden">
              <div className="space-y-2 border-b-[1.5px] border-ink bg-band p-3">
                <label className="block space-y-1 text-xs font-semibold">
                  {side === "left" ? "Left algorithm" : "Right algorithm"}
                  <Select value={id} onValueChange={(value) => choose(side, value as ArrayId)}>
                    <SelectTrigger className="w-full border-ink bg-paper shadow-none">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {options.map((algorithm) => (
                        <SelectItem key={algorithm.id} value={algorithm.id}>
                          {algorithm.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </label>
                <div className="flex flex-wrap gap-2 font-mono text-xs">
                  <span className="chip bg-paper">Time {info.time}</span>
                  <span className="chip bg-paper">Space {info.space}</span>
                </div>
              </div>
              <div className="space-y-3 p-3">
                <div className="rounded-md border border-ink/30 bg-background px-2">
                  <ArrayStage step={step as ArrayStep} />
                </div>
                <p className="font-mono text-xs text-muted-foreground">
                  Step {index + 1} / {steps.length} · Comparisons {step.comparisons} · Writes{" "}
                  {step.writes}
                </p>
                <p className="rounded border border-ink/30 bg-highlight/35 p-2 text-sm">
                  {step.explanation}
                </p>
              </div>
            </section>
          );
        })}
      </div>
      <section className="panel space-y-3 p-4">
        <h2 className="font-display text-lg font-bold">Synchronized playback</h2>
        <Playback player={player} />
        <p className="text-xs text-muted-foreground">
          Each tick advances one recorded step. The shorter trace stays on its final step.
        </p>
      </section>
    </>
  );
}

function edgeText(graph: Graph) {
  return graph.edges
    .map((e) => vertexLabel(e.from) + "-" + vertexLabel(e.to) + ":" + e.weight)
    .join(", ");
}

function parseGraphEdges(text: string, graph: Graph): Graph {
  const ids = new Set(graph.vertices.map((v) => v.id));
  const edges: Graph["edges"] = [];
  if (!text.trim()) return { ...graph, edges };
  for (const part of text.toUpperCase().split(",")) {
    const match = /^\s*([A-H])\s*-\s*([A-H])\s*:\s*(\d{1,2})\s*$/.exec(part);
    if (!match) throw new Error("Use edges like A-B:4, B-C:2.");
    const from = match[1]!.charCodeAt(0) - 65,
      to = match[2]!.charCodeAt(0) - 65;
    if (!ids.has(from) || !ids.has(to) || from === to)
      throw new Error("Use two different vertices in the graph.");
    if (
      edges.some(
        (e) =>
          (e.from === from && e.to === to) || (!graph.directed && e.from === to && e.to === from),
      )
    )
      throw new Error("Remove duplicate edges.");
    edges.push({ id: edges.length, from, to, weight: Number(match[3]) });
  }
  return { ...graph, edges };
}

function GraphComparison() {
  const [graph, setGraph] = useState(() => graphPreset("simple"));
  const [selectedPreset, setSelectedPreset] = useState<GraphPreset | null>("simple");
  const [draft, setDraft] = useState(() => edgeText(graph));
  const [left, setLeft] = useState<GraphAlgorithm>("bfs");
  const [right, setRight] = useState<GraphAlgorithm>("dfs");
  const [start, setStart] = useState(0);
  const [goal, setGoal] = useState(5);
  const [error, setError] = useState("");
  const leftSteps = useMemo(
    () => graphFrames(graph, left, start, goal),
    [graph, left, start, goal],
  );
  const rightSteps = useMemo(
    () => graphFrames(graph, right, start, goal),
    [graph, right, start, goal],
  );
  const player = usePlayback(Math.max(leftSteps.length, rightSteps.length));
  function preset(id: GraphPreset) {
    const next = graphPreset(id);
    setGraph(next);
    setSelectedPreset(id);
    setDraft(edgeText(next));
    setError("");
    if (!compatible(left, next.directed)) setLeft(next.directed ? "topological" : "bfs");
    if (!compatible(right, next.directed)) setRight(next.directed ? "bfs" : "dijkstra");
    player.reset();
  }
  function apply() {
    try {
      setGraph(parseGraphEdges(draft, graph));
      setSelectedPreset(null);
      setError("");
      player.reset();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Invalid edges.");
    }
  }
  return (
    <>
      <section className="panel space-y-3 p-4">
        <h2 className="font-display text-lg font-bold">Shared graph</h2>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["simple", "Unweighted"],
              ["weighted", "Weighted"],
              ["dag", "Directed acyclic"],
            ] as const
          ).map(([id, label]) => (
            <FilterButton
              key={id}
              active={selectedPreset === id}
              layoutId="comparison-graph-preset-active"
              onClick={() => preset(id)}
            >
              {label}
            </FilterButton>
          ))}
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <label className="min-w-48 flex-1 space-y-1 text-xs font-semibold">
            Edges ({graph.directed ? "directed" : "undirected"})
            <input
              className={field + " block w-full font-mono"}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
          </label>
          <Button size="sm" onClick={apply}>
            Apply edges
          </Button>
          {(["Start", "Destination"] as const).map((label) => (
            <label key={label} className="space-y-1 text-xs font-semibold">
              {label}
              <Select
                value={String(label === "Start" ? start : goal)}
                onValueChange={(value) => {
                  (label === "Start" ? setStart : setGoal)(Number(value));
                  player.reset();
                }}
              >
                <SelectTrigger className="w-24 border-ink bg-paper shadow-none">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {graph.vertices.map((vertex) => (
                    <SelectItem key={vertex.id} value={String(vertex.id)}>
                      {vertexLabel(vertex.id)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          Use A-B:4 for an edge of weight 4. Edit vertex positions and graph direction in Graph Lab.
        </p>
        {error && (
          <p role="alert" className="text-sm font-semibold text-primary">
            {error}
          </p>
        )}
      </section>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        {(["left", "right"] as const).map((side) => {
          const id = side === "left" ? left : right;
          const steps = side === "left" ? leftSteps : rightSteps;
          const index = Math.min(player.index, steps.length - 1);
          const frame: GraphFrame = steps[index]!;
          return (
            <section key={side} className="panel-raised overflow-hidden">
              <div className="space-y-2 border-b-[1.5px] border-ink bg-band p-3">
                <label className="block space-y-1 text-xs font-semibold">
                  {side === "left" ? "Left algorithm" : "Right algorithm"}
                  <Select
                    value={id}
                    onValueChange={(value) => {
                      (side === "left" ? setLeft : setRight)(value as GraphAlgorithm);
                      player.reset();
                    }}
                  >
                    <SelectTrigger className="w-full border-ink bg-paper shadow-none">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {graphAlgorithmIds.map((algorithm) => (
                        <SelectItem
                          key={algorithm}
                          value={algorithm}
                          disabled={!compatible(algorithm, graph.directed)}
                        >
                          {graphAlgorithms[algorithm].name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </label>
                <span className="chip bg-paper font-mono">Time {graphAlgorithms[id].time}</span>
              </div>
              <div className="space-y-3 p-3">
                <div className="rounded-md border border-ink/30 bg-background">
                  <GraphCanvas graph={graph} frame={frame} start={start} goal={goal} />
                </div>
                <p className="font-mono text-xs text-muted-foreground">
                  Step {index + 1} / {steps.length} · Checks {frame.checks} · Visited{" "}
                  {frame.visited.length}
                </p>
                <p className="rounded border border-ink/30 bg-highlight/35 p-2 text-sm">
                  {frame.note}
                </p>
                <p className="font-mono text-xs text-muted-foreground">
                  Order {frame.order.map(vertexLabel).join(" → ") || "—"}
                </p>
              </div>
            </section>
          );
        })}
      </div>
      <section className="panel space-y-3 p-4">
        <h2 className="font-display text-lg font-bold">Synchronized playback</h2>
        <Playback player={player} />
        <p className="text-xs text-muted-foreground">
          Algorithms may solve different problems. Compare their decisions and outputs in context.
        </p>
      </section>
    </>
  );
}
