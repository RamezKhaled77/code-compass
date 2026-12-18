import assert from "node:assert/strict";
import test from "node:test";

import { algorithms } from "../src/features/visualizer/catalog.ts";
import {
  arraySteps,
  graphSteps,
  parseEdges,
  parseValues,
} from "../src/features/visualizer/engine.ts";

test("sorting algorithms finish with a sorted copy and valid pseudocode lines", () => {
  for (const id of ["bubble", "selection", "insertion", "merge", "quick", "heap"]) {
    for (const input of [
      [5, 2, 2, -3, 9, 0],
      [1, 2],
      [3, 3, 3],
      [4, 3, 2, 1],
    ]) {
      const original = [...input];
      const steps = arraySteps(id, input, 0);
      assert.deepEqual(
        steps.at(-1).values,
        [...input].sort((a, b) => a - b),
        id,
      );
      assert.deepEqual(input, original);
      const algorithm = algorithms.find((item) => item.id === id);
      assert.ok(steps.every((step) => step.line >= -1 && step.line < algorithm.pseudocode.length));
      assert.equal(steps.at(-1).settled.length, input.length);
    }
  }
});

test("search handles matches, missing targets and binary ordering", () => {
  for (const id of ["linear", "binary"]) {
    assert.match(arraySteps(id, [1, 3, 5, 7], 5).at(-1).explanation, /Found 5/);
    assert.match(arraySteps(id, [1, 3, 5, 7], 4).at(-1).explanation, /not in/);
  }
  assert.throws(() => arraySteps("binary", [3, 1], 1), /ascending/);
});

test("graph traversal visits reachable vertices once and preserves frontier state", () => {
  const edges = parseEdges("A-B, A-C, B-D, C-D, B-A", 5);
  assert.equal(edges.length, 4);
  for (const id of ["bfs", "dfs"]) {
    const steps = graphSteps(id, 5, edges, 0);
    const final = steps.at(-1);
    assert.deepEqual([...final.visited].sort(), [0, 1, 2, 3]);
    assert.deepEqual(final.frontier, []);
    assert.equal(steps[0].frontier[0], 0);
    assert.equal(steps[0].visited.length, 0);
    assert.deepEqual(graphSteps(id, 5, edges, 4).at(-1).visited, [4]);
  }
  assert.deepEqual(graphSteps("bfs", 5, edges, 0).at(-1).visited, [0, 1, 2, 3]);
});

test("depth-first search follows the active path before backtracking", () => {
  const edges = parseEdges("A-B, A-C, B-C, B-D", 4);
  const steps = graphSteps("dfs", 4, edges, 0);
  assert.deepEqual(steps.at(-1).visited, [0, 1, 2, 3]);
  assert.ok(steps.some((step) => step.frontier.join(",") === "0,1,2"));
  assert.ok(steps.some((step) => step.explanation.includes("Backtrack")));
});

test("input parsing rejects invalid values and edges", () => {
  assert.deepEqual(parseValues("-4, 0 12"), [-4, 0, 12]);
  for (const input of ["", "1", "1, x", "1, 1000", "1.2, 3"]) {
    assert.throws(() => parseValues(input));
  }
  for (const input of ["A-A", "A-H", "AB", "A-B,"]) {
    assert.throws(() => parseEdges(input, 4));
  }
  assert.deepEqual(parseEdges("", 4), []);
});
