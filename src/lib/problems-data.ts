import type { Problem } from "./cp-types";

/**
 * Mirror of the backend's built-in problem set (backend/app/problems.py).
 * Used so the editor is usable before a backend URL is configured; once a
 * backend is connected, GET /api/problems is the source of truth.
 */
export const BUILTIN_PROBLEMS: Problem[] = [
  {
    id: "sum-two",
    title: "Sum of Two Numbers",
    difficulty: "Easy",
    statement: "Read two integers a and b from stdin and print their sum.",
    time_limit_ms: 2000,
    memory_mb: 256,
    starter: `#include <bits/stdc++.h>
using namespace std;

int main() {
    int a, b;
    cin >> a >> b;
    cout << a + b << endl;
    return 0;
}
`,
    tests: [
      { input: "2 3\n", expected: "5\n" },
      { input: "-10 4\n", expected: "-6\n" },
    ],
  },
  {
    id: "reverse-array",
    title: "Reverse an Array",
    difficulty: "Easy",
    statement:
      "First line: n. Second line: n integers. Print them reversed, space separated.",
    time_limit_ms: 2000,
    memory_mb: 256,
    starter: `#include <bits/stdc++.h>
using namespace std;

int main() {
    int n;
    cin >> n;
    vector<int> a(n);
    for (int i = 0; i < n; i++) cin >> a[i];
    for (int i = n - 1; i >= 0; i--) {
        cout << a[i];
        if (i) cout << ' ';
    }
    cout << endl;
    return 0;
}
`,
    tests: [
      { input: "5\n1 2 3 4 5\n", expected: "5 4 3 2 1\n" },
      { input: "1\n42\n", expected: "42\n" },
    ],
  },
  {
    id: "fib-recursive",
    title: "Fibonacci (Recursive)",
    difficulty: "Medium",
    statement:
      "Read n (0 <= n <= 25) and print the n-th Fibonacci number using recursion. Best problem for watching the call stack grow and unwind in Trace mode.",
    time_limit_ms: 2000,
    memory_mb: 256,
    starter: `#include <bits/stdc++.h>
using namespace std;

int fib(int n) {
    if (n < 2) return n;
    return fib(n - 1) + fib(n - 2);
}

int main() {
    int n;
    cin >> n;
    cout << fib(n) << endl;
    return 0;
}
`,
    tests: [
      { input: "5\n", expected: "5\n" },
      { input: "10\n", expected: "55\n" },
    ],
  },
  {
    id: "binary-search",
    title: "Binary Search",
    difficulty: "Medium",
    statement:
      "First line: n and target. Second line: n sorted integers. Print the 0-based index of target, or -1.",
    time_limit_ms: 2000,
    memory_mb: 256,
    starter: `#include <bits/stdc++.h>
using namespace std;

int main() {
    int n, target;
    cin >> n >> target;
    vector<int> a(n);
    for (int i = 0; i < n; i++) cin >> a[i];
    int lo = 0, hi = n - 1, ans = -1;
    while (lo <= hi) {
        int mid = (lo + hi) / 2;
        if (a[mid] == target) { ans = mid; break; }
        if (a[mid] < target) lo = mid + 1; else hi = mid - 1;
    }
    cout << ans << endl;
    return 0;
}
`,
    tests: [
      { input: "6 7\n1 3 5 7 9 11\n", expected: "3\n" },
      { input: "5 4\n1 2 3 5 6\n", expected: "-1\n" },
    ],
  },
  {
    id: "two-sum",
    title: "Two Sum (Hash Map)",
    difficulty: "Hard",
    statement:
      "First line: n and target. Second line: n integers. Print the two 0-based indices (ascending) whose values sum to target, or -1 -1.",
    time_limit_ms: 2000,
    memory_mb: 256,
    starter: `#include <bits/stdc++.h>
using namespace std;

int main() {
    int n, target;
    cin >> n >> target;
    vector<int> a(n);
    for (int i = 0; i < n; i++) cin >> a[i];
    unordered_map<int,int> seen;
    for (int i = 0; i < n; i++) {
        auto it = seen.find(target - a[i]);
        if (it != seen.end()) { cout << it->second << ' ' << i << endl; return 0; }
        seen[a[i]] = i;
    }
    cout << "-1 -1" << endl;
    return 0;
}
`,
    tests: [
      { input: "4 9\n2 7 11 15\n", expected: "0 1\n" },
      { input: "3 100\n1 2 3\n", expected: "-1 -1\n" },
    ],
  },
];
