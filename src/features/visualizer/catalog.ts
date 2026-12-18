export type AlgorithmId =
  | "bubble"
  | "selection"
  | "insertion"
  | "merge"
  | "quick"
  | "heap"
  | "linear"
  | "binary"
  | "bfs"
  | "dfs";

export type Category = "Sorting" | "Searching" | "Graphs";

export type Algorithm = {
  id: AlgorithmId;
  name: string;
  category: Category;
  description: string;
  time: string;
  space: string;
  pseudocode: string[];
};

export const algorithms: Algorithm[] = [
  {
    id: "bubble",
    name: "Bubble sort",
    category: "Sorting",
    description: "Compare neighbors and move the largest remaining value to the end of each pass.",
    time: "O(n²)",
    space: "O(1)",
    pseudocode: [
      "for end from n − 1 down to 1",
      "  for i from 0 to end − 1",
      "    if a[i] > a[i + 1]",
      "      swap a[i], a[i + 1]",
    ],
  },
  {
    id: "selection",
    name: "Selection sort",
    category: "Sorting",
    description:
      "Find the smallest value in the remaining portion and place it at the next position.",
    time: "O(n²)",
    space: "O(1)",
    pseudocode: [
      "for i from 0 to n − 2",
      "  min = i",
      "  for j from i + 1 to n − 1",
      "    if a[j] < a[min]: min = j",
      "  swap a[i], a[min]",
    ],
  },
  {
    id: "insertion",
    name: "Insertion sort",
    category: "Sorting",
    description:
      "Insert each value into the already sorted prefix by moving it past larger neighbors.",
    time: "O(n²)",
    space: "O(1)",
    pseudocode: [
      "for i from 1 to n − 1",
      "  j = i",
      "  while j > 0 and a[j − 1] > a[j]",
      "    swap a[j − 1], a[j]",
      "    j = j − 1",
    ],
  },
  {
    id: "merge",
    name: "Merge sort",
    category: "Sorting",
    description: "Split the array into halves, sort each half, and merge them in order.",
    time: "O(n log n)",
    space: "O(n)",
    pseudocode: [
      "sort(lo, hi):",
      "  if lo >= hi: return",
      "  mid = floor((lo + hi) / 2)",
      "  sort(lo, mid); sort(mid + 1, hi)",
      "  merge the two sorted halves",
      "    write the next smallest value",
    ],
  },
  {
    id: "quick",
    name: "Quicksort",
    category: "Sorting",
    description: "Partition around the last value as pivot, then sort each side recursively.",
    time: "O(n²) worst",
    space: "O(n) worst",
    pseudocode: [
      "sort(lo, hi):",
      "  if lo >= hi: return",
      "  pivot = a[hi]; i = lo",
      "  for j from lo to hi − 1",
      "    if a[j] < pivot: swap a[i++], a[j]",
      "  swap a[i], a[hi]",
      "  sort both sides of i",
    ],
  },
  {
    id: "heap",
    name: "Heap sort",
    category: "Sorting",
    description: "Build a max heap, then move the largest value to the end repeatedly.",
    time: "O(n log n)",
    space: "O(1)",
    pseudocode: [
      "build a max heap",
      "for end from n − 1 down to 1",
      "  swap a[0], a[end]",
      "  sift down the root within [0, end)",
      "    compare parent and children",
      "    swap with the larger child",
    ],
  },
  {
    id: "linear",
    name: "Linear search",
    category: "Searching",
    description: "Inspect values from left to right until the target is found or the array ends.",
    time: "O(n)",
    space: "O(1)",
    pseudocode: ["for i from 0 to n − 1", "  if a[i] == target: return i", "return not found"],
  },
  {
    id: "binary",
    name: "Binary search",
    category: "Searching",
    description:
      "Search a sorted array by comparing the middle value and discarding half the range.",
    time: "O(log n)",
    space: "O(1)",
    pseudocode: [
      "lo = 0; hi = n − 1",
      "while lo <= hi",
      "  mid = floor((lo + hi) / 2)",
      "  if a[mid] == target: return mid",
      "  if a[mid] < target: lo = mid + 1",
      "  else: hi = mid − 1",
      "return not found",
    ],
  },
  {
    id: "bfs",
    name: "Breadth-first search",
    category: "Graphs",
    description: "Visit reachable vertices level by level using a first-in, first-out queue.",
    time: "O(V + E)",
    space: "O(V)",
    pseudocode: [
      "queue = [start]; mark start seen",
      "while queue is not empty",
      "  v = dequeue",
      "  visit v",
      "  for each unseen neighbor u of v",
      "    mark u seen; enqueue u",
    ],
  },
  {
    id: "dfs",
    name: "Depth-first search",
    category: "Graphs",
    description: "Explore each branch as far as possible before backtracking, using a stack.",
    time: "O(V + E)",
    space: "O(V)",
    pseudocode: [
      "stack = [start]; mark start seen",
      "while stack is not empty",
      "  v = top of stack",
      "  if first entering v: visit v",
      "  if v has another neighbor u: inspect u",
      "    if u is unseen: mark seen; push u",
      "  else: pop v and backtrack",
    ],
  },
];

export const defaultValues = [42, 18, 67, 9, 35, 54, 26];
export const defaultEdges = "A-B, A-C, B-D, B-E, C-F, E-F";
export const categories: Category[] = ["Sorting", "Searching", "Graphs"];
