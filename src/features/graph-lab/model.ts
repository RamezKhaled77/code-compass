export type Vertex = { id: number; x: number; y: number };
export type GraphEdge = { id: number; from: number; to: number; weight: number };
export type Graph = { directed: boolean; vertices: Vertex[]; edges: GraphEdge[] };
export type GraphAlgorithm = "bfs" | "dfs" | "dijkstra" | "prim" | "kruskal" | "topological";
export type GraphFrame = {
  current: number | null;
  edge: number | null;
  visited: number[];
  frontier: number[];
  selected: number[];
  distances: Record<number, number | null>;
  parents: Record<number, number | null>;
  indegrees: Record<number, number>;
  order: number[];
  checks: number;
  note: string;
};

export const graphAlgorithms: Record<
  GraphAlgorithm,
  { name: string; time: string; description: string }
> = {
  bfs: {
    name: "Breadth-first search",
    time: "O(V + E)",
    description: "Visit vertices in layers using a queue.",
  },
  dfs: {
    name: "Depth-first search",
    time: "O(V + E)",
    description: "Follow each branch before backtracking.",
  },
  dijkstra: {
    name: "Dijkstra",
    time: "O(V² + E)",
    description: "Find shortest paths with nonnegative edge weights.",
  },
  prim: {
    name: "Prim",
    time: "O(VE)",
    description: "Grow a minimum spanning tree from the start vertex.",
  },
  kruskal: {
    name: "Kruskal",
    time: "O(E log E)",
    description: "Join components using the lightest available edges.",
  },
  topological: {
    name: "Topological sort",
    time: "O(V + E)",
    description: "Order a directed acyclic graph using in-degrees.",
  },
};
export const graphAlgorithmIds = Object.keys(graphAlgorithms) as GraphAlgorithm[];
export const vertexLabel = (id: number) => String.fromCharCode(65 + id);
export const compatible = (id: GraphAlgorithm, directed: boolean) =>
  id === "topological" ? directed : id === "prim" || id === "kruskal" ? !directed : true;

const vertices: Vertex[] = [
  { id: 0, x: 90, y: 180 },
  { id: 1, x: 235, y: 65 },
  { id: 2, x: 235, y: 295 },
  { id: 3, x: 410, y: 75 },
  { id: 4, x: 410, y: 285 },
  { id: 5, x: 550, y: 180 },
];
export function graphPreset(preset: "weighted" | "dag" | "simple"): Graph {
  const pairs: [number, number, number][] =
    preset === "dag"
      ? [
          [0, 1, 1],
          [0, 2, 1],
          [1, 3, 1],
          [2, 3, 1],
          [3, 4, 1],
          [4, 5, 1],
        ]
      : [
          [0, 1, 4],
          [0, 2, 2],
          [1, 2, 1],
          [1, 3, 5],
          [2, 4, 3],
          [3, 5, 2],
          [4, 5, 4],
        ];
  return {
    directed: preset === "dag",
    vertices: vertices.map((v) => ({ ...v })),
    edges: pairs.map(([from, to, weight], id) => ({
      id,
      from,
      to,
      weight: preset === "simple" ? 1 : weight,
    })),
  };
}

export function graphFrames(
  graph: Graph,
  algorithm: GraphAlgorithm,
  start: number,
  goal: number,
): GraphFrame[] {
  if (!compatible(algorithm, graph.directed))
    throw new Error("Choose an algorithm compatible with the graph direction.");
  const ids = graph.vertices.map((v) => v.id).sort((a, b) => a - b);
  if (!ids.includes(start) || !ids.includes(goal))
    throw new Error("Choose existing start and destination vertices.");
  const adjacency = new Map(ids.map((id) => [id, [] as { to: number; edge: GraphEdge }[]]));
  for (const edge of graph.edges) {
    adjacency.get(edge.from)!.push({ to: edge.to, edge });
    if (!graph.directed) adjacency.get(edge.to)!.push({ to: edge.from, edge });
  }
  adjacency.forEach((items) => items.sort((a, b) => a.to - b.to));
  const frames: GraphFrame[] = [];
  const visited: number[] = [],
    frontier: number[] = [],
    selected: number[] = [],
    order: number[] = [];
  const distances: Record<number, number | null> = Object.fromEntries(ids.map((id) => [id, null]));
  const parents: Record<number, number | null> = Object.fromEntries(ids.map((id) => [id, null]));
  const indegrees: Record<number, number> = Object.fromEntries(ids.map((id) => [id, 0]));
  let checks = 0;
  const record = (note: string, current: number | null = null, edge: number | null = null) => {
    frames.push({
      current,
      edge,
      visited: [...visited],
      frontier: [...frontier],
      selected: [...selected],
      distances: { ...distances },
      parents: { ...parents },
      indegrees: { ...indegrees },
      order: [...order],
      checks,
      note,
    });
  };
  record("Start with the current graph.");
  if (algorithm === "bfs") {
    const seen = new Set([start]);
    frontier.push(start);
    distances[start] = 0;
    record("Enqueue " + vertexLabel(start) + ".", start);
    while (frontier.length) {
      const v = frontier.shift()!;
      visited.push(v);
      order.push(v);
      record("Visit " + vertexLabel(v) + ".", v);
      for (const { to, edge } of adjacency.get(v)!) {
        checks++;
        record("Inspect the edge to " + vertexLabel(to) + ".", v, edge.id);
        if (seen.has(to)) continue;
        seen.add(to);
        frontier.push(to);
        parents[to] = v;
        distances[to] = distances[v]! + 1;
        record("Enqueue " + vertexLabel(to) + " at the next level.", to, edge.id);
      }
    }
  } else if (algorithm === "dfs") {
    const seen = new Set<number>();
    const visit = (v: number, parent: number | null, depth: number) => {
      seen.add(v);
      visited.push(v);
      order.push(v);
      frontier.push(v);
      parents[v] = parent;
      distances[v] = depth;
      record("Visit " + vertexLabel(v) + " and push it onto the active path.", v);
      for (const { to, edge } of adjacency.get(v)!) {
        checks++;
        record("Inspect the edge to " + vertexLabel(to) + ".", v, edge.id);
        if (!seen.has(to)) visit(to, v, depth + 1);
      }
      frontier.pop();
      record("Backtrack from " + vertexLabel(v) + ".", v);
    };
    visit(start, null, 0);
  } else if (algorithm === "dijkstra") {
    const settled = new Set<number>();
    distances[start] = 0;
    frontier.push(start);
    record("Set the start distance to zero.", start);
    while (frontier.length) {
      let min = 0;
      for (let i = 1; i < frontier.length; i++) {
        const a = frontier[i]!,
          b = frontier[min]!;
        if (distances[a]! < distances[b]! || (distances[a] === distances[b] && a < b)) min = i;
      }
      const v = frontier.splice(min, 1)[0]!;
      if (settled.has(v)) continue;
      settled.add(v);
      visited.push(v);
      order.push(v);
      record("Settle " + vertexLabel(v) + " at distance " + distances[v] + ".", v);
      for (const { to, edge } of adjacency.get(v)!) {
        checks++;
        const candidate = distances[v]! + edge.weight;
        record(
          "Check the route to " + vertexLabel(to) + " with cost " + candidate + ".",
          v,
          edge.id,
        );
        if (!settled.has(to) && (distances[to] === null || candidate < distances[to]!)) {
          if (distances[to] === null) frontier.push(to);
          distances[to] = candidate;
          parents[to] = v;
          record("Update the distance to " + vertexLabel(to) + ".", to, edge.id);
        }
      }
    }
    const path: number[] = [];
    for (let v: number | null = goal; v !== null; v = parents[v] ?? null) path.push(v);
    if (distances[goal] !== null) {
      for (let i = 1; i < path.length; i++) {
        const edge = graph.edges.find(
          (e) =>
            (e.from === path[i] && e.to === path[i - 1]) ||
            (!graph.directed && e.to === path[i] && e.from === path[i - 1]),
        );
        if (edge) selected.push(edge.id);
      }
      record(
        "Shortest path to " +
          vertexLabel(goal) +
          ": " +
          path.reverse().map(vertexLabel).join(" → ") +
          ".",
      );
      return frames;
    }
    record("The destination is unreachable.");
    return frames;
  } else if (algorithm === "prim") {
    const inTree = new Set([start]);
    visited.push(start);
    order.push(start);
    frontier.push(start);
    record("Start the tree at " + vertexLabel(start) + ".", start);
    while (true) {
      let best: GraphEdge | null = null;
      for (const edge of graph.edges) {
        checks++;
        const a = inTree.has(edge.from),
          b = inTree.has(edge.to);
        if (
          a !== b &&
          (!best || edge.weight < best.weight || (edge.weight === best.weight && edge.id < best.id))
        )
          best = edge;
      }
      if (!best) break;
      const next = inTree.has(best.from) ? best.to : best.from;
      record("Choose the lightest edge leaving the tree.", next, best.id);
      selected.push(best.id);
      visited.push(next);
      order.push(next);
      inTree.add(next);
      record("Add " + vertexLabel(next) + " to the tree.", next, best.id);
    }
    frontier.length = 0;
    record(
      visited.length === ids.length
        ? "Minimum spanning tree complete."
        : "The start component is complete. Other vertices are disconnected.",
    );
    return frames;
  } else if (algorithm === "kruskal") {
    const parent = new Map(ids.map((id) => [id, id]));
    const find = (id: number): number => {
      let root = id;
      while (parent.get(root) !== root) root = parent.get(root)!;
      while (id !== root) {
        const next = parent.get(id)!;
        parent.set(id, root);
        id = next;
      }
      return root;
    };
    for (const edge of [...graph.edges].sort((a, b) => a.weight - b.weight || a.id - b.id)) {
      checks++;
      record("Inspect the next lightest edge.", null, edge.id);
      const a = find(edge.from),
        b = find(edge.to);
      if (a === b) {
        record("Skip this edge because it would create a cycle.", null, edge.id);
        continue;
      }
      parent.set(a, b);
      selected.push(edge.id);
      record("Join two components with this edge.", null, edge.id);
    }
    record("Minimum spanning forest complete.");
    return frames;
  } else if (algorithm === "topological") {
    for (const edge of graph.edges) indegrees[edge.to] = indegrees[edge.to]! + 1;
    frontier.push(...ids.filter((id) => indegrees[id] === 0));
    record("Queue vertices with zero incoming edges.");
    while (frontier.length) {
      const v = frontier.shift()!;
      visited.push(v);
      order.push(v);
      record("Append " + vertexLabel(v) + " to the ordering.", v);
      for (const { to, edge } of adjacency.get(v)!) {
        checks++;
        indegrees[to] = indegrees[to]! - 1;
        record("Remove an incoming edge from " + vertexLabel(to) + ".", v, edge.id);
        if (indegrees[to] === 0) {
          frontier.push(to);
          record("Queue " + vertexLabel(to) + ".", to);
        }
      }
    }
    record(
      order.length === ids.length
        ? "Topological ordering complete."
        : "A cycle prevents a complete topological ordering.",
    );
    return frames;
  }
  record("All reachable vertices have been visited.");
  return frames;
}
