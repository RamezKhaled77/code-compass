export type StructureKind = "stack" | "queue" | "list" | "bst" | "heap";
export type OperationId =
  | "push"
  | "pop"
  | "peek"
  | "enqueue"
  | "dequeue"
  | "front"
  | "insert"
  | "delete"
  | "search"
  | "reverse"
  | "inorder"
  | "preorder"
  | "postorder"
  | "extract"
  | "heapify";

export type ListNode = { id: number; value: number; next: number | null };
export type TreeNode = { id: number; value: number; left: number | null; right: number | null };
export type Structure =
  | { kind: "stack" | "queue" | "heap"; values: number[] }
  | { kind: "list"; nodes: ListNode[]; head: number | null }
  | { kind: "bst"; nodes: TreeNode[]; root: number | null };

export type Frame = {
  state: Structure;
  active: number[];
  note: string;
  output: string | null;
};

export type Operation = {
  id: OperationId;
  label: string;
  input: "none" | "value" | "index" | "indexValue" | "values";
  complexity: string;
};

export const structures: Record<
  StructureKind,
  { name: string; description: string; operations: Operation[] }
> = {
  stack: {
    name: "Stack",
    description: "Last in, first out. Add and remove values at the top.",
    operations: [
      { id: "push", label: "Push", input: "value", complexity: "O(1)" },
      { id: "pop", label: "Pop", input: "none", complexity: "O(1)" },
      { id: "peek", label: "Peek", input: "none", complexity: "O(1)" },
    ],
  },
  queue: {
    name: "Queue",
    description: "First in, first out. Add at the rear and remove from the front.",
    operations: [
      { id: "enqueue", label: "Enqueue", input: "value", complexity: "O(1)" },
      { id: "dequeue", label: "Dequeue", input: "none", complexity: "O(1)" },
      { id: "front", label: "Front", input: "none", complexity: "O(1)" },
    ],
  },
  list: {
    name: "Linked list",
    description: "A singly linked sequence of nodes, each pointing to the next node.",
    operations: [
      { id: "insert", label: "Insert", input: "indexValue", complexity: "O(n)" },
      { id: "delete", label: "Delete", input: "index", complexity: "O(n)" },
      { id: "search", label: "Search", input: "value", complexity: "O(n)" },
      { id: "reverse", label: "Reverse", input: "none", complexity: "O(n)" },
    ],
  },
  bst: {
    name: "Binary search tree",
    description: "Smaller values go left and larger values go right. Values are unique.",
    operations: [
      { id: "insert", label: "Insert", input: "value", complexity: "O(h)" },
      { id: "delete", label: "Delete", input: "value", complexity: "O(h)" },
      { id: "search", label: "Search", input: "value", complexity: "O(h)" },
      { id: "inorder", label: "In-order", input: "none", complexity: "O(n)" },
      { id: "preorder", label: "Pre-order", input: "none", complexity: "O(n)" },
      { id: "postorder", label: "Post-order", input: "none", complexity: "O(n)" },
    ],
  },
  heap: {
    name: "Max heap",
    description: "A complete binary tree stored in an array, with the largest value at the root.",
    operations: [
      { id: "insert", label: "Insert", input: "value", complexity: "O(log n)" },
      { id: "extract", label: "Extract max", input: "none", complexity: "O(log n)" },
      { id: "peek", label: "Peek", input: "none", complexity: "O(1)" },
      { id: "heapify", label: "Build heap", input: "values", complexity: "O(n)" },
    ],
  },
};

export const kinds: StructureKind[] = ["stack", "queue", "list", "bst", "heap"];
export const capacity = 12;
export const seedValues = [24, 12, 36, 8, 18];

export function parseNumbers(text: string, allowEmpty = false): number[] {
  const parts = text
    .trim()
    .split(/[\s,]+/)
    .filter(Boolean);
  if (
    (!allowEmpty && !parts.length) ||
    parts.length > capacity ||
    parts.some((part) => !/^-?\d+$/.test(part))
  ) {
    throw new Error("Enter up to 12 integers separated by commas or spaces.");
  }
  const values = parts.map(Number);
  if (values.some((value) => !Number.isSafeInteger(value) || Math.abs(value) > 999)) {
    throw new Error("Values must be integers between −999 and 999.");
  }
  return values;
}

function swap(values: number[], a: number, b: number) {
  [values[a], values[b]] = [values[b]!, values[a]!];
}

export function createStructure(kind: StructureKind, values: number[]): Structure {
  if (values.length > capacity) throw new Error("The structure can hold at most 12 values.");
  if (kind === "stack" || kind === "queue") return { kind, values: [...values] };
  if (kind === "list") {
    return {
      kind,
      head: values.length ? 0 : null,
      nodes: values.map((value, id) => ({
        id,
        value,
        next: id + 1 < values.length ? id + 1 : null,
      })),
    };
  }
  if (kind === "bst") {
    if (new Set(values).size !== values.length)
      throw new Error("A binary search tree requires unique values.");
    const nodes: TreeNode[] = [];
    let root: number | null = null;
    for (const value of values) {
      const id = nodes.length;
      nodes.push({ id, value, left: null, right: null });
      if (root === null) {
        root = id;
        continue;
      }
      let current = nodes[root]!;
      while (true) {
        const side = value < current.value ? "left" : "right";
        const child = current[side];
        if (child === null) {
          current[side] = id;
          break;
        }
        current = nodes[child]!;
      }
    }
    return { kind, nodes, root };
  }
  const heap = [...values];
  for (let i = Math.floor(heap.length / 2) - 1; i >= 0; i--) {
    let parent = i;
    while (true) {
      let largest = parent;
      const left = parent * 2 + 1;
      const right = left + 1;
      if (left < heap.length && heap[left]! > heap[largest]!) largest = left;
      if (right < heap.length && heap[right]! > heap[largest]!) largest = right;
      if (largest === parent) break;
      swap(heap, parent, largest);
      parent = largest;
    }
  }
  return { kind, values: heap };
}

export function sizeOf(state: Structure): number {
  return "values" in state ? state.values.length : state.nodes.length;
}

export type Arguments = { value: number; index: number; values: number[] };

export function runOperation(initial: Structure, operation: OperationId, args: Arguments): Frame[] {
  if (!structures[initial.kind].operations.some((item) => item.id === operation)) {
    throw new Error("This operation is unavailable for the selected structure.");
  }
  const state = structuredClone(initial);
  const frames: Frame[] = [];
  const record = (note: string, active: number[] = [], output: string | null = null) => {
    frames.push({ state: structuredClone(state), active: [...active], note, output });
  };
  const finish = (note: string, active: number[] = [], output: string | null = null) => {
    record(note, active, output);
    return frames;
  };
  const requireRoom = () => {
    if (sizeOf(state) >= capacity) throw new Error("The structure is full. Remove a value first.");
  };
  record("Start with the current structure.");

  if (state.kind === "stack" || state.kind === "queue") {
    const values = state.values;
    const isStack = state.kind === "stack";
    if (operation === "push" || operation === "enqueue") {
      requireRoom();
      values.push(args.value);
      return finish(isStack ? "Push the value onto the top." : "Add the value to the rear.", [
        values.length - 1,
      ]);
    }
    if (!values.length) return finish("The structure is empty.", [], "Empty");
    const index = isStack ? values.length - 1 : 0;
    const value = values[index]!;
    record(isStack ? "Inspect the top value." : "Inspect the front value.", [index]);
    if (operation === "pop" || operation === "dequeue") {
      if (isStack) values.pop();
      else values.shift();
      return finish(`Remove ${value}.`, [], String(value));
    }
    return finish(`The ${isStack ? "top" : "front"} value is ${value}.`, [index], String(value));
  }

  if (state.kind === "list") {
    const nodes = state.nodes;
    const get = (id: number) => nodes.find((node) => node.id === id)!;
    if (operation === "insert" || operation === "delete") {
      const index = args.index;
      const max = operation === "insert" ? nodes.length : nodes.length - 1;
      if (!Number.isInteger(index) || index < 0 || index > max)
        throw new Error("Index is outside the list.");
      if (operation === "insert") requireRoom();
      let previous: number | null = null;
      let current = state.head;
      for (let i = 0; i < index; i++) {
        record(`Move to position ${i + 1}.`, current === null ? [] : [current]);
        previous = current;
        current = get(current!).next;
      }
      if (operation === "insert") {
        const id = Math.max(-1, ...nodes.map((node) => node.id)) + 1;
        nodes.push({ id, value: args.value, next: current });
        record("Create a node pointing to the next node.", [id]);
        if (previous === null) state.head = id;
        else get(previous).next = id;
        return finish("Link the new node into the list.", [id]);
      }
      const removed = get(current!);
      record("Locate the node to delete.", [removed.id]);
      if (previous === null) state.head = removed.next;
      else get(previous).next = removed.next;
      state.nodes = nodes.filter((node) => node.id !== removed.id);
      return finish(`Remove ${removed.value} and reconnect the list.`, [], String(removed.value));
    }
    if (operation === "search") {
      let current = state.head;
      let index = 0;
      while (current !== null) {
        const node = get(current);
        record(`Compare ${node.value} at position ${index} with ${args.value}.`, [current]);
        if (node.value === args.value)
          return finish(`Found at position ${index}.`, [current], String(index));
        current = node.next;
        index++;
      }
      return finish("The value was not found.", [], "Not found");
    }
    if (operation === "reverse") {
      let previous: number | null = null;
      let current = state.head;
      while (current !== null) {
        const node = get(current);
        const next = node.next;
        node.next = previous;
        record("Reverse this node’s next pointer.", [current]);
        previous = current;
        current = next;
      }
      state.head = previous;
      return finish("Move the head to the new first node.", previous === null ? [] : [previous]);
    }
  }

  if (state.kind === "bst") {
    const tree = state;
    const get = (id: number) => tree.nodes.find((node) => node.id === id)!;
    if (operation === "inorder" || operation === "preorder" || operation === "postorder") {
      const result: number[] = [];
      const visit = (id: number | null) => {
        if (id === null) return;
        const node = get(id);
        const emit = () => {
          result.push(node.value);
          record(`Visit ${node.value}.`, [id], result.join(", "));
        };
        if (operation === "preorder") emit();
        visit(node.left);
        if (operation === "inorder") emit();
        visit(node.right);
        if (operation === "postorder") emit();
      };
      visit(tree.root);
      return finish("Traversal complete.", [], result.join(", ") || "Empty");
    }
    let parent: number | null = null;
    let current = tree.root;
    let side: "left" | "right" = "left";
    while (current !== null) {
      const node = get(current);
      record(`Compare ${args.value} with ${node.value}.`, [current]);
      if (args.value === node.value) break;
      parent = current;
      side = args.value < node.value ? "left" : "right";
      current = node[side];
    }
    if (operation === "search") {
      return current === null
        ? finish("The value was not found.", [], "Not found")
        : finish("The value was found.", [current], String(args.value));
    }
    if (operation === "insert") {
      if (current !== null)
        return finish("The value is already in the tree.", [current], "Duplicate");
      requireRoom();
      const id = Math.max(-1, ...tree.nodes.map((node) => node.id)) + 1;
      tree.nodes.push({ id, value: args.value, left: null, right: null });
      if (parent === null) tree.root = id;
      else get(parent)[side] = id;
      return finish(`Insert ${args.value} as a leaf.`, [id]);
    }
    if (operation === "delete") {
      if (current === null) return finish("The value was not found.", [], "Not found");
      let node = get(current);
      if (node.left !== null && node.right !== null) {
        let successorParent = node.id;
        let successor = get(node.right);
        let successorSide: "left" | "right" = "right";
        while (successor.left !== null) {
          record("Find the smallest value in the right subtree.", [successor.id]);
          successorParent = successor.id;
          successorSide = "left";
          successor = get(successor.left);
        }
        node.value = successor.value;
        record("Copy the in-order successor into this node.", [node.id, successor.id]);
        parent = successorParent;
        side = successorSide;
        node = successor;
      }
      const child = node.left ?? node.right;
      if (parent === null) tree.root = child;
      else get(parent)[side] = child;
      tree.nodes = tree.nodes.filter((item) => item.id !== node.id);
      return finish("Remove the node and reconnect its child, if any.");
    }
  }

  if (state.kind === "heap") {
    const values = state.values;
    const siftDown = (start: number) => {
      let parent = start;
      while (true) {
        let largest = parent;
        const left = parent * 2 + 1;
        const right = left + 1;
        if (left < values.length && values[left]! > values[largest]!) largest = left;
        if (right < values.length && values[right]! > values[largest]!) largest = right;
        if (left < values.length)
          record("Compare the parent with its children.", [
            parent,
            left,
            ...(right < values.length ? [right] : []),
          ]);
        if (largest === parent) break;
        swap(values, parent, largest);
        record("Swap the parent with its larger child.", [parent, largest]);
        parent = largest;
      }
    };
    if (operation === "heapify") {
      state.values = [...args.values];
      // Use the replacement array for the remaining steps.
      return [...frames, ...heapBuildFrames(state)];
    }
    if (operation === "insert") {
      requireRoom();
      values.push(args.value);
      let child = values.length - 1;
      record("Append the new value at the end.", [child]);
      while (child > 0) {
        const parent = Math.floor((child - 1) / 2);
        record("Compare the child with its parent.", [child, parent]);
        if (values[parent]! >= values[child]!) break;
        swap(values, child, parent);
        record("Move the larger value upward.", [child, parent]);
        child = parent;
      }
      return finish("The max-heap order is restored.", [child]);
    }
    if (!values.length) return finish("The heap is empty.", [], "Empty");
    const max = values[0]!;
    record("Inspect the maximum at the root.", [0]);
    if (operation === "peek") return finish(`The maximum is ${max}.`, [0], String(max));
    if (operation === "extract") {
      const last = values.pop()!;
      if (values.length) {
        values[0] = last;
        record("Move the last value to the root.", [0]);
        siftDown(0);
      }
      return finish(`Extracted ${max}. The heap order is restored.`, [], String(max));
    }
  }
  return frames;
}

function heapBuildFrames(
  initial: Extract<Structure, { kind: "stack" | "queue" | "heap" }>,
): Frame[] {
  const state = structuredClone(initial);
  const values = state.values;
  const frames: Frame[] = [];
  const record = (note: string, active: number[]) =>
    frames.push({ state: structuredClone(state), active, note, output: null });
  record("Replace the heap with the supplied array.", []);
  for (let i = Math.floor(values.length / 2) - 1; i >= 0; i--) {
    let parent = i;
    while (true) {
      let largest = parent;
      const left = parent * 2 + 1;
      const right = left + 1;
      if (left < values.length && values[left]! > values[largest]!) largest = left;
      if (right < values.length && values[right]! > values[largest]!) largest = right;
      if (left < values.length)
        record("Compare the parent with its children.", [
          parent,
          left,
          ...(right < values.length ? [right] : []),
        ]);
      if (largest === parent) break;
      swap(values, parent, largest);
      record("Swap the parent with its larger child.", [parent, largest]);
      parent = largest;
    }
  }
  record("The max heap is ready.", []);
  return frames;
}
