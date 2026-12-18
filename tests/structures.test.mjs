import assert from "node:assert/strict";
import test from "node:test";

import { createStructure, parseNumbers, runOperation } from "../src/features/structures/model.ts";

const args = (value = 0, index = 0, values = []) => ({ value, index, values });
const run = (state, operation, input = args()) => runOperation(state, operation, input).at(-1);
const listValues = (state) => {
  const result = [];
  let id = state.head;
  while (id !== null) {
    assert.ok(result.length < state.nodes.length, "list must not contain a cycle");
    const node = state.nodes.find((item) => item.id === id);
    assert.ok(node);
    result.push(node.value);
    id = node.next;
  }
  assert.equal(result.length, state.nodes.length);
  return result;
};
const treeValues = (state) => {
  const walk = (id) => {
    if (id === null) return [];
    const node = state.nodes.find((item) => item.id === id);
    assert.ok(node);
    return [...walk(node.left), node.value, ...walk(node.right)];
  };
  return walk(state.root);
};
const checkHeap = (values) => {
  for (let i = 1; i < values.length; i++) {
    assert.ok(values[Math.floor((i - 1) / 2)] >= values[i]);
  }
};

test("stack and queue preserve their removal order and empty behavior", () => {
  const stack = createStructure("stack", [1, 2]);
  const pushed = run(stack, "push", args(3)).state;
  assert.equal(run(pushed, "pop").output, "3");
  assert.deepEqual(stack.values, [1, 2]);
  const queue = createStructure("queue", [1, 2]);
  const added = run(queue, "enqueue", args(3)).state;
  assert.equal(run(added, "dequeue").output, "1");
  assert.equal(run(createStructure("queue", []), "front").output, "Empty");
});

test("linked list insertion, deletion, search and reversal update pointers", () => {
  let state = createStructure("list", [1, 2, 3]);
  state = run(state, "insert", args(9, 1)).state;
  assert.deepEqual(listValues(state), [1, 9, 2, 3]);
  assert.equal(run(state, "search", args(2)).output, "2");
  state = run(state, "delete", args(0, 1)).state;
  state = run(state, "reverse").state;
  assert.deepEqual(listValues(state), [3, 2, 1]);
  assert.throws(() => run(state, "delete", args(0, 3)), /Index/);
});

test("BST deletion handles leaves, single children and two children", () => {
  let state = createStructure("bst", [8, 3, 10, 1, 6, 14, 4, 7, 13]);
  for (const value of [1, 14, 8, 3, 10, 6, 4, 7, 13]) {
    state = run(state, "delete", args(value)).state;
    const values = treeValues(state);
    assert.deepEqual(
      values,
      [...values].sort((a, b) => a - b),
    );
    assert.ok(!values.includes(value));
    assert.equal(values.length, state.nodes.length);
  }
  assert.equal(state.root, null);
  assert.throws(() => createStructure("bst", [2, 2]), /unique/);
});

test("heap build, insertion and extraction maintain max-heap order", () => {
  let state = createStructure("heap", [3, 1, 8, 4, 2]);
  checkHeap(state.values);
  state = run(state, "insert", args(12)).state;
  checkHeap(state.values);
  assert.equal(run(state, "peek").output, "12");
  const extracted = run(state, "extract");
  assert.equal(extracted.output, "12");
  checkHeap(extracted.state.values);
  state = run(extracted.state, "heapify", args(0, 0, [2, 9, 4, 7])).state;
  checkHeap(state.values);
  assert.equal(state.values[0], 9);
});

test("input limits and invalid operations are reported", () => {
  assert.deepEqual(parseNumbers("", true), []);
  assert.throws(() => parseNumbers("1, x"));
  assert.throws(() => parseNumbers("1000"));
  assert.throws(() => run(createStructure("stack", Array(12).fill(1)), "push", args(2)), /full/);
  assert.throws(() => run(createStructure("stack", []), "dequeue"), /unavailable/);
});
