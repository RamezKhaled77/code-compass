"use client";

import { useMemo, useState } from "react";
import { FilterButton } from "@/features/learning/FilterButton";
import { Playback } from "@/features/learning/Playback";
import { usePlayback } from "@/features/learning/usePlayback";
import { Button } from "@/shared/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import { GraphCanvas } from "./GraphCanvas";
import {
  compatible,
  graphAlgorithmIds,
  graphAlgorithms,
  graphFrames,
  graphPreset,
  vertexLabel,
  type Graph,
  type GraphAlgorithm,
} from "./model";

type Mode = "move" | "connect" | "delete";
type Preset = "weighted" | "dag" | "simple";
const field = "rounded border border-ink bg-paper px-3 py-2 text-sm";
const edgeName = (from: number, to: number, directed: boolean) =>
  vertexLabel(from) + (directed ? " → " : " — ") + vertexLabel(to);

export function GraphLab() {
  const [graph, setGraph] = useState<Graph>(() => graphPreset("weighted"));
  const [selectedPreset, setSelectedPreset] = useState<Preset | null>("weighted");
  const [algorithm, setAlgorithm] = useState<GraphAlgorithm>("dijkstra");
  const [start, setStart] = useState(0);
  const [goal, setGoal] = useState(5);
  const [mode, setMode] = useState<Mode>("move");
  const [from, setFrom] = useState(0);
  const [to, setTo] = useState(1);
  const [weight, setWeight] = useState("1");
  const [selectedEdge, setSelectedEdge] = useState<number | null>(null);
  const [error, setError] = useState("");
  const frames = useMemo(
    () => graphFrames(graph, algorithm, start, goal),
    [graph, algorithm, start, goal],
  );
  const player = usePlayback(frames.length);
  const frame = frames[player.index]!;
  const edge = graph.edges.find((item) => item.id === selectedEdge);

  function update(next: Graph) {
    const ids = next.vertices.map((v) => v.id);
    if (!ids.includes(start)) setStart(ids[0]!);
    if (!ids.includes(goal)) setGoal(ids[ids.length - 1]!);
    if (!ids.includes(from)) setFrom(ids[0]!);
    if (!ids.includes(to)) setTo(ids[ids.length - 1]!);
    if (!compatible(algorithm, next.directed)) setAlgorithm(next.directed ? "topological" : "prim");
    setGraph(next);
    setSelectedPreset(null);
    setSelectedEdge(null);
    setError("");
    player.reset();
  }
  function preset(value: Preset) {
    const next = graphPreset(value);
    setStart(0);
    setGoal(5);
    setFrom(0);
    setTo(1);
    setMode("move");
    update(next);
    setSelectedPreset(value);
    setAlgorithm(value === "dag" ? "topological" : value === "weighted" ? "dijkstra" : "bfs");
  }
  function readWeight() {
    const n = Number(weight);
    if (!/^\d+$/.test(weight.trim()) || !Number.isInteger(n) || n > 99)
      throw new Error("Enter a weight from 0 to 99.");
    return n;
  }
  function addEdge(a = from, b = to) {
    try {
      if (a === b) throw new Error("Choose two different vertices.");
      if (
        graph.edges.some(
          (e) => (e.from === a && e.to === b) || (!graph.directed && e.from === b && e.to === a),
        )
      ) {
        throw new Error("That edge already exists.");
      }
      const w = readWeight();
      const id = Math.max(-1, ...graph.edges.map((e) => e.id)) + 1;
      update({ ...graph, edges: [...graph.edges, { id, from: a, to: b, weight: w }] });
      setSelectedEdge(id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not add edge.");
    }
  }
  function vertexAction(id: number) {
    if (mode === "connect") {
      if (selectedVertex === null) {
        setSelectedVertex(id);
        setError("");
      } else {
        addEdge(selectedVertex, id);
        setSelectedVertex(null);
      }
    } else if (mode === "delete") {
      if (graph.vertices.length <= 1) {
        setError("Keep at least one vertex.");
        return;
      }
      update({
        ...graph,
        vertices: graph.vertices.filter((v) => v.id !== id),
        edges: graph.edges.filter((e) => e.from !== id && e.to !== id),
      });
    }
  }
  const [selectedVertex, setSelectedVertex] = useState<number | null>(null);
  function addVertex() {
    if (graph.vertices.length >= 8) return;
    const id = Array.from({ length: 8 }, (_, i) => i).find(
      (i) => !graph.vertices.some((v) => v.id === i),
    )!;
    const candidates = Array.from({ length: 35 }, (_, i) => ({
      x: 45 + (i % 7) * 90,
      y: 40 + Math.floor(i / 7) * 70,
    }));
    const space = (p: { x: number; y: number }) =>
      Math.min(...graph.vertices.map((v) => Math.hypot(v.x - p.x, v.y - p.y)));
    candidates.sort((a, b) => space(b) - space(a));
    update({
      ...graph,
      vertices: [...graph.vertices, { id, ...candidates[0]! }].sort((a, b) => a.id - b.id),
    });
  }
  function changeDirection(directed: boolean) {
    const edges = graph.edges.filter(
      (e, i, all) => directed || !all.slice(0, i).some((p) => p.from === e.to && p.to === e.from),
    );
    update({ ...graph, directed, edges });
  }
  function saveWeight() {
    if (!edge) return;
    try {
      const w = readWeight();
      update({
        ...graph,
        edges: graph.edges.map((e) => (e.id === edge.id ? { ...e, weight: w } : e)),
      });
      setSelectedEdge(edge.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Invalid weight.");
    }
  }
  const vertexOptions = graph.vertices.map((vertex) => (
    <SelectItem key={vertex.id} value={String(vertex.id)}>
      {vertexLabel(vertex.id)}
    </SelectItem>
  ));

  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto max-w-7xl space-y-5 px-3 py-6 sm:px-4">
        <div>
          <p className="font-mono text-xs font-semibold uppercase tracking-widest text-primary">
            Learning lab
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold sm:text-4xl">
            Interactive Graph Lab
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Build a graph, choose an algorithm and inspect each decision.
          </p>
        </div>
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
          <section className="panel-raised overflow-hidden">
            <div className="border-b-[1.5px] border-ink bg-band px-4 py-3">
              <h2 className="font-display text-xl font-bold">Graph canvas</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                {mode === "move"
                  ? "Drag vertices to reposition them."
                  : mode === "connect"
                    ? "Select two vertices to add an edge."
                    : "Select a vertex to remove it and its edges."}{" "}
                Select an edge to edit its weight.
              </p>
            </div>
            <div className="space-y-4 p-4">
              <div className="flex flex-wrap gap-2">
                {(["move", "connect", "delete"] as const).map((item) => (
                  <FilterButton
                    key={item}
                    active={mode === item}
                    layoutId="graph-lab-mode-active"
                    onClick={() => {
                      setMode(item);
                      setSelectedVertex(null);
                      setError("");
                    }}
                  >
                    {item[0]!.toUpperCase() + item.slice(1)}
                  </FilterButton>
                ))}
                <Button
                  size="sm"
                  variant="outline"
                  disabled={graph.vertices.length >= 8}
                  onClick={addVertex}
                >
                  Add vertex
                </Button>
              </div>
              <div className="rounded-md border border-ink/30 bg-background p-1">
                <GraphCanvas
                  graph={graph}
                  frame={frame}
                  start={start}
                  goal={goal}
                  mode={mode}
                  selectedVertex={selectedVertex}
                  onVertex={vertexAction}
                  onEdge={(id) => {
                    setSelectedEdge(id);
                    setWeight(String(graph.edges.find((e) => e.id === id)!.weight));
                  }}
                  onMove={(id, x, y) =>
                    setGraph((g) => ({
                      ...g,
                      vertices: g.vertices.map((v) => (v.id === id ? { ...v, x, y } : v)),
                    }))
                  }
                />
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                {[
                  ["bg-paper", "Unseen"],
                  ["bg-info", "Frontier"],
                  ["bg-primary", "Current"],
                  ["bg-ok", "Visited"],
                ].map(([color, name]) => (
                  <span key={name} className="flex items-center gap-1.5">
                    <i className={"size-3 rounded-sm border border-ink " + color} />
                    {name}
                  </span>
                ))}
                <span>Solid ring · start</span>
                <span>Dashed ring · destination</span>
              </div>
              <Playback player={player} />
              <div className="rounded-md border border-ink bg-highlight/35 p-3" aria-live="polite">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Current step
                </p>
                <p className="mt-1 text-sm font-medium">{frame.note}</p>
              </div>
            </div>
          </section>
          <aside className="space-y-4">
            <section className="panel space-y-3 p-4">
              <h2 className="font-display text-lg font-bold">Algorithm</h2>
              <Select
                value={algorithm}
                onValueChange={(value) => {
                  setAlgorithm(value as GraphAlgorithm);
                  player.reset();
                }}
              >
                <SelectTrigger
                  aria-label="Algorithm"
                  className="w-full border-ink bg-paper shadow-none"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {graphAlgorithmIds.map((id) => (
                    <SelectItem key={id} value={id} disabled={!compatible(id, graph.directed)}>
                      {graphAlgorithms[id].name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-sm text-muted-foreground">
                {graphAlgorithms[algorithm].description}
              </p>
              <span className="chip bg-band">Time {graphAlgorithms[algorithm].time}</span>
              <div className="flex flex-wrap gap-3">
                <label className="space-y-1 text-xs font-semibold">
                  Start
                  <Select
                    value={String(start)}
                    onValueChange={(value) => {
                      setStart(Number(value));
                      player.reset();
                    }}
                  >
                    <SelectTrigger className="w-24 border-ink bg-paper shadow-none">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>{vertexOptions}</SelectContent>
                  </Select>
                </label>
                <label className="space-y-1 text-xs font-semibold">
                  Destination (Dijkstra)
                  <Select
                    value={String(goal)}
                    onValueChange={(value) => {
                      setGoal(Number(value));
                      player.reset();
                    }}
                  >
                    <SelectTrigger className="w-24 border-ink bg-paper shadow-none">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>{vertexOptions}</SelectContent>
                  </Select>
                </label>
              </div>
            </section>
            <section className="panel space-y-3 p-4">
              <h2 className="font-display text-lg font-bold">Edit graph</h2>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={graph.directed}
                  onChange={(e) => changeDirection(e.target.checked)}
                  className="accent-primary"
                />{" "}
                Directed edges
              </label>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ["weighted", "Weighted"],
                    ["dag", "DAG"],
                    ["simple", "Unweighted"],
                  ] as const
                ).map(([id, name]) => (
                  <FilterButton
                    key={id}
                    active={selectedPreset === id}
                    layoutId="graph-lab-preset-active"
                    onClick={() => preset(id)}
                  >
                    {name}
                  </FilterButton>
                ))}
              </div>
              <div className="flex flex-wrap items-end gap-2">
                <label className="space-y-1 text-xs font-semibold">
                  From
                  <Select value={String(from)} onValueChange={(value) => setFrom(Number(value))}>
                    <SelectTrigger className="w-24 border-ink bg-paper shadow-none">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>{vertexOptions}</SelectContent>
                  </Select>
                </label>
                <label className="space-y-1 text-xs font-semibold">
                  To
                  <Select value={String(to)} onValueChange={(value) => setTo(Number(value))}>
                    <SelectTrigger className="w-24 border-ink bg-paper shadow-none">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>{vertexOptions}</SelectContent>
                  </Select>
                </label>
                <label className="space-y-1 text-xs font-semibold">
                  Weight
                  <input
                    className={field + " block w-20"}
                    value={weight}
                    onChange={(e) => setWeight(e.target.value)}
                    inputMode="numeric"
                  />
                </label>
                <Button size="sm" onClick={() => addEdge()}>
                  Add edge
                </Button>
              </div>
              <label className="block space-y-1 text-xs font-semibold">
                Existing edges
                <Select
                  value={selectedEdge === null ? "none" : String(selectedEdge)}
                  onValueChange={(value) => {
                    const id = value === "none" ? null : Number(value);
                    setSelectedEdge(id);
                    const found = graph.edges.find((item) => item.id === id);
                    if (found) setWeight(String(found.weight));
                  }}
                >
                  <SelectTrigger className="w-full border-ink bg-paper shadow-none">
                    <SelectValue placeholder="Select an edge" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Select an edge</SelectItem>
                    {graph.edges.map((edge) => (
                      <SelectItem key={edge.id} value={String(edge.id)}>
                        {edgeName(edge.from, edge.to, graph.directed)} · {edge.weight}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </label>
              {edge && (
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={saveWeight}>
                    Save weight
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      update({ ...graph, edges: graph.edges.filter((e) => e.id !== edge.id) })
                    }
                  >
                    Remove edge
                  </Button>
                </div>
              )}
              {error && (
                <p role="alert" className="text-sm font-semibold text-primary">
                  {error}
                </p>
              )}
            </section>
          </aside>
        </div>
        <section className="panel space-y-3 p-4">
          <h2 className="font-display text-lg font-bold">Algorithm state</h2>
          <div className="flex flex-wrap gap-2 font-mono text-xs">
            <span className="chip bg-band">Checks {frame.checks}</span>
            <span className="chip bg-band">
              Order {frame.order.map(vertexLabel).join(" → ") || "—"}
            </span>
            <span className="chip bg-band">
              {algorithm === "dijkstra" ? "Priority queue" : "Frontier"}{" "}
              {[...frame.frontier]
                .sort((a, b) =>
                  algorithm === "dijkstra"
                    ? (frame.distances[a] ?? Infinity) - (frame.distances[b] ?? Infinity) || a - b
                    : 0,
                )
                .map(vertexLabel)
                .join(" → ") || "—"}
            </span>
            {(algorithm === "prim" || algorithm === "kruskal") && (
              <span className="chip bg-band">
                Selected weight{" "}
                {graph.edges
                  .filter((e) => frame.selected.includes(e.id))
                  .reduce((sum, e) => sum + e.weight, 0)}
              </span>
            )}
          </div>
          {(algorithm === "dijkstra" || algorithm === "bfs" || algorithm === "dfs") && (
            <div className="overflow-x-auto">
              <table className="w-full text-left font-mono text-xs">
                <thead>
                  <tr className="border-b border-ink">
                    <th className="p-2">Vertex</th>
                    <th className="p-2">{algorithm === "dijkstra" ? "Distance" : "Depth"}</th>
                    <th className="p-2">Parent</th>
                  </tr>
                </thead>
                <tbody>
                  {graph.vertices.map((v) => (
                    <tr key={v.id} className="border-b border-ink/20">
                      <td className="p-2">{vertexLabel(v.id)}</td>
                      <td className="p-2">{frame.distances[v.id] ?? "∞"}</td>
                      <td className="p-2">
                        {frame.parents[v.id] == null ? "—" : vertexLabel(frame.parents[v.id]!)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {algorithm === "topological" && (
            <div className="overflow-x-auto">
              <table className="w-full text-left font-mono text-xs">
                <thead>
                  <tr className="border-b border-ink">
                    <th className="p-2">Vertex</th>
                    <th className="p-2">Remaining in-degree</th>
                  </tr>
                </thead>
                <tbody>
                  {graph.vertices.map((v) => (
                    <tr key={v.id} className="border-b border-ink/20">
                      <td className="p-2">{vertexLabel(v.id)}</td>
                      <td className="p-2">{frame.indegrees[v.id]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
