import assert from "node:assert/strict";
import test from "node:test";
import { compatible, graphFrames, graphPreset } from "../src/features/graph-lab/model.ts";

const last = (graph, algorithm, start = 0, goal = 5) =>
  graphFrames(graph, algorithm, start, goal).at(-1);

test("Dijkstra finds weighted shortest paths and reports unreachable vertices", () => {
  const graph = graphPreset("weighted");
  const result = last(graph, "dijkstra");
  assert.equal(result.distances[5], 9);
  assert.deepEqual(
    result.selected.sort((a, b) => a - b),
    [1, 4, 6],
  );
  const disconnected = { ...graph, edges: graph.edges.filter((e) => e.from !== 5 && e.to !== 5) };
  assert.equal(last(disconnected, "dijkstra").distances[5], null);
  assert.match(last(disconnected, "dijkstra").note, /unreachable/);
  assert.equal(last(graph, "dijkstra", 0, 0).selected.length, 0);
});

test("Prim and Kruskal agree on the minimum spanning tree weight", () => {
  const graph = graphPreset("weighted");
  const weight = (ids) =>
    graph.edges.filter((e) => ids.includes(e.id)).reduce((sum, e) => sum + e.weight, 0);
  const prim = last(graph, "prim").selected;
  const kruskal = last(graph, "kruskal").selected;
  assert.equal(prim.length, 5);
  assert.equal(kruskal.length, 5);
  assert.equal(weight(prim), weight(kruskal));
  assert.equal(weight(prim), 12);
});

test("directed traversal and topological cycle detection", () => {
  const dag = graphPreset("dag");
  const order = last(dag, "topological").order;
  for (const edge of dag.edges) assert.ok(order.indexOf(edge.from) < order.indexOf(edge.to));
  const cyclic = { ...dag, edges: [...dag.edges, { id: 99, from: 5, to: 0, weight: 1 }] };
  assert.match(last(cyclic, "topological").note, /cycle/);
  assert.equal(compatible("prim", true), false);
  assert.throws(() => graphFrames(dag, "prim", 0, 5), /compatible/);
  for (const id of ["bfs", "dfs"]) {
    const result = last(dag, id);
    assert.equal(new Set(result.visited).size, 6);
    assert.equal(result.visited.length, 6);
    assert.deepEqual(result.frontier, []);
  }
});

test("zero-weight edges and disconnected spanning forests", () => {
  const graph = graphPreset("weighted");
  const zero = {
    ...graph,
    edges: [
      { id: 0, from: 0, to: 1, weight: 0 },
      { id: 1, from: 1, to: 2, weight: 2 },
    ],
  };
  assert.equal(last(zero, "dijkstra").distances[2], 2);
  assert.equal(last(zero, "prim").selected.length, 2);
  assert.equal(last(zero, "kruskal").selected.length, 2);
});
