import type { AlgorithmId } from "./catalog";

export type Edge = readonly [number, number];
export type ArrayStep = {
  kind: "array";
  values: number[];
  active: number[];
  settled: number[];
  line: number;
  explanation: string;
  comparisons: number;
  writes: number;
};
export type GraphStep = {
  kind: "graph";
  current: number | null;
  seen: number[];
  visited: number[];
  frontier: number[];
  line: number;
  explanation: string;
  comparisons: number;
  writes: number;
};
export type Step = ArrayStep | GraphStep;

export function parseValues(text: string): number[] {
  const parts = text
    .trim()
    .split(/[\s,]+/)
    .filter(Boolean);
  if (parts.length < 2 || parts.length > 12 || parts.some((part) => !/^-?\d+$/.test(part))) {
    throw new Error("Enter 2–12 integers separated by commas or spaces.");
  }
  const values = parts.map(Number);
  if (values.some((value) => !Number.isSafeInteger(value) || Math.abs(value) > 999)) {
    throw new Error("Each value must be an integer between −999 and 999.");
  }
  return values;
}

export function parseEdges(text: string, count: number): Edge[] {
  if (!text.trim()) return [];
  const edges: Edge[] = [];
  const seen = new Set<string>();
  for (const part of text
    .toUpperCase()
    .split(",")
    .map((item) => item.trim())) {
    const match = /^([A-H])\s*-\s*([A-H])$/.exec(part);
    if (!match) throw new Error("Use edges like A-B, B-C, separated by commas.");
    const a = match[1]!.charCodeAt(0) - 65;
    const b = match[2]!.charCodeAt(0) - 65;
    if (a >= count || b >= count || a === b) {
      throw new Error("Edges must connect two different vertices in the selected range.");
    }
    const key = [a, b].sort((x, y) => x - y).join("-");
    if (!seen.has(key)) {
      seen.add(key);
      edges.push([a, b]);
    }
  }
  return edges;
}

export function arraySteps(
  id: Exclude<AlgorithmId, "bfs" | "dfs">,
  input: number[],
  target: number,
): ArrayStep[] {
  const a = [...input];
  const steps: ArrayStep[] = [];
  let comparisons = 0;
  let writes = 0;
  let settled: number[] = [];
  const record = (line: number, explanation: string, active: number[] = []) => {
    steps.push({
      kind: "array",
      values: [...a],
      active,
      settled: [...settled],
      line,
      explanation,
      comparisons,
      writes,
    });
  };
  const swap = (i: number, j: number) => {
    if (i !== j) {
      [a[i], a[j]] = [a[j]!, a[i]!];
      writes += 2;
    }
  };
  record(-1, "Start with the supplied array.");
  if (id === "bubble") {
    for (let end = a.length - 1; end > 0; end--) {
      for (let i = 0; i < end; i++) {
        comparisons++;
        record(2, `Compare ${a[i]} and ${a[i + 1]}.`, [i, i + 1]);
        if (a[i]! > a[i + 1]!) {
          swap(i, i + 1);
          record(3, "Swap the neighbors because the left value is larger.", [i, i + 1]);
        }
      }
      settled.push(end);
    }
  } else if (id === "selection") {
    for (let i = 0; i < a.length - 1; i++) {
      let min = i;
      record(1, `Set the minimum position to ${i}.`, [i]);
      for (let j = i + 1; j < a.length; j++) {
        comparisons++;
        record(3, `Compare ${a[j]} with the current minimum ${a[min]}.`, [min, j]);
        if (a[j]! < a[min]!) min = j;
      }
      swap(i, min);
      settled.push(i);
      record(4, `Place the minimum at position ${i}.`, [i]);
    }
  } else if (id === "insertion") {
    for (let i = 1; i < a.length; i++) {
      let j = i;
      while (j > 0) {
        comparisons++;
        record(2, `Compare ${a[j - 1]} and ${a[j]} in the sorted prefix.`, [j - 1, j]);
        if (a[j - 1]! <= a[j]!) break;
        swap(j - 1, j);
        record(3, "Move the smaller value one position left.", [j - 1, j]);
        j--;
      }
    }
  } else if (id === "merge") {
    const sort = (lo: number, hi: number) => {
      if (lo >= hi) return;
      const mid = Math.floor((lo + hi) / 2);
      record(2, `Split positions ${lo}–${hi} at ${mid}.`, [lo, mid, hi]);
      sort(lo, mid);
      sort(mid + 1, hi);
      const left = a.slice(lo, mid + 1);
      const right = a.slice(mid + 1, hi + 1);
      let i = 0;
      let j = 0;
      for (let k = lo; k <= hi; k++) {
        if (i < left.length && j < right.length) comparisons++;
        const takeLeft = j >= right.length || (i < left.length && left[i]! <= right[j]!);
        a[k] = takeLeft ? left[i++]! : right[j++]!;
        writes++;
        record(5, `Write ${a[k]} into position ${k} while merging the halves.`, [k]);
      }
    };
    sort(0, a.length - 1);
  } else if (id === "quick") {
    const sort = (lo: number, hi: number) => {
      if (lo >= hi) return;
      const pivot = a[hi]!;
      let i = lo;
      record(2, `Choose ${pivot} as the pivot.`, [hi]);
      for (let j = lo; j < hi; j++) {
        comparisons++;
        record(4, `Compare ${a[j]} with pivot ${pivot}.`, [j, hi]);
        if (a[j]! < pivot) {
          swap(i, j);
          record(4, "Move the smaller value into the left partition.", [i, j]);
          i++;
        }
      }
      swap(i, hi);
      record(5, `Place the pivot at position ${i}.`, [i]);
      sort(lo, i - 1);
      sort(i + 1, hi);
    };
    sort(0, a.length - 1);
  } else if (id === "heap") {
    const siftDown = (root: number, end: number, building: boolean) => {
      let parent = root;
      while (parent * 2 + 1 < end) {
        const left = parent * 2 + 1;
        const right = left + 1;
        let largest = parent;
        comparisons++;
        if (a[left]! > a[largest]!) largest = left;
        if (right < end) {
          comparisons++;
          if (a[right]! > a[largest]!) largest = right;
        }
        record(building ? 0 : 4, "Compare the parent with its children.", [
          parent,
          left,
          ...(right < end ? [right] : []),
        ]);
        if (largest === parent) break;
        swap(parent, largest);
        record(building ? 0 : 5, "Move the larger child above its parent.", [parent, largest]);
        parent = largest;
      }
    };
    for (let i = Math.floor(a.length / 2) - 1; i >= 0; i--) siftDown(i, a.length, true);
    for (let end = a.length - 1; end > 0; end--) {
      swap(0, end);
      settled.push(end);
      record(2, "Move the maximum to its final position.", [0, end]);
      siftDown(0, end, false);
    }
  } else if (id === "linear") {
    for (let i = 0; i < a.length; i++) {
      comparisons++;
      record(1, `Check whether ${a[i]} equals ${target}.`, [i]);
      if (a[i] === target) {
        settled = [i];
        record(1, `Found ${target} at index ${i}.`, [i]);
        return steps;
      }
    }
    record(2, `${target} is not in the array.`);
    return steps;
  } else if (id === "binary") {
    if (a.some((value, i) => i > 0 && value < a[i - 1]!)) {
      throw new Error("Binary search requires values in ascending order.");
    }
    let lo = 0;
    let hi = a.length - 1;
    while (lo <= hi) {
      const mid = Math.floor((lo + hi) / 2);
      comparisons++;
      record(3, `Compare the middle value ${a[mid]} with ${target} in range ${lo}–${hi}.`, [mid]);
      if (a[mid] === target) {
        settled = [mid];
        record(3, `Found ${target} at index ${mid}.`, [mid]);
        return steps;
      }
      if (a[mid]! < target) {
        lo = mid + 1;
        record(4, `Discard indices through ${mid}; search the right half.`, [mid]);
      } else {
        hi = mid - 1;
        record(5, `Discard indices from ${mid} onward; search the left half.`, [mid]);
      }
    }
    record(6, `${target} is not in the array.`);
    return steps;
  }
  settled = a.map((_, index) => index);
  record(-1, "The array is sorted.");
  return steps;
}

export function graphSteps(
  id: "bfs" | "dfs",
  count: number,
  edges: Edge[],
  start: number,
): GraphStep[] {
  const adjacency = Array.from({ length: count }, () => [] as number[]);
  for (const [a, b] of edges) {
    adjacency[a]!.push(b);
    adjacency[b]!.push(a);
  }
  adjacency.forEach((neighbors) => neighbors.sort((a, b) => a - b));
  const frontier = [start];
  const seen = new Set([start]);
  const visited: number[] = [];
  const steps: GraphStep[] = [];
  let comparisons = 0;
  const record = (line: number, explanation: string, current: number | null) => {
    steps.push({
      kind: "graph",
      current,
      seen: [...seen],
      visited: [...visited],
      frontier: [...frontier],
      line,
      explanation,
      comparisons,
      writes: visited.length,
    });
  };
  const label = (v: number) => String.fromCharCode(65 + v);
  record(0, `Add ${label(start)} to the ${id === "bfs" ? "queue" : "stack"}.`, null);
  if (id === "dfs") {
    const cursors = [-1];
    while (frontier.length) {
      const depth = frontier.length - 1;
      const v = frontier[depth]!;
      const cursor = cursors[depth]!;
      if (cursor === -1) {
        visited.push(v);
        cursors[depth] = 0;
        record(3, `Visit vertex ${label(v)}.`, v);
      } else if (cursor < adjacency[v]!.length) {
        const u = adjacency[v]![cursor]!;
        cursors[depth] = cursor + 1;
        comparisons++;
        record(4, `Inspect neighbor ${label(u)} of ${label(v)}.`, v);
        if (!seen.has(u)) {
          seen.add(u);
          frontier.push(u);
          cursors.push(-1);
          record(5, `Push ${label(u)} onto the active path.`, u);
        }
      } else {
        frontier.pop();
        cursors.pop();
        record(6, `Backtrack from ${label(v)}.`, frontier.at(-1) ?? null);
      }
    }
    record(-1, "All vertices reachable from the start have been visited.", null);
    return steps;
  }
  while (frontier.length) {
    const v = frontier.shift()!;
    visited.push(v);
    record(3, `Visit vertex ${label(v)}.`, v);
    const neighbors = adjacency[v]!;
    for (const u of neighbors) {
      comparisons++;
      record(4, `Inspect neighbor ${label(u)} of ${label(v)}.`, v);
      if (!seen.has(u)) {
        seen.add(u);
        frontier.push(u);
        record(5, `${label(u)} is new. Add it to the ${id === "bfs" ? "queue" : "stack"}.`, v);
      }
    }
  }
  record(-1, "All vertices reachable from the start have been visited.", null);
  return steps;
}
