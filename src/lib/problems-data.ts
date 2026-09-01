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
  {
    id: "even-odd",
    title: "Even or Odd",
    difficulty: "Easy",
    statement: "Read an integer n and print \"Even\" if it is even, otherwise \"Odd\".",
    time_limit_ms: 2000,
    memory_mb: 256,
    starter: `#include <bits/stdc++.h>
using namespace std;

int main() {
    int n;
    cin >> n;
    if (n % 2 == 0) cout << "Even" << endl;
    else cout << "Odd" << endl;
    return 0;
}
`,
    tests: [
      { input: "4\n", expected: "Even\n" },
      { input: "7\n", expected: "Odd\n" },
    ],
  },
  {
    id: "sum-to-n",
    title: "Sum from 1 to N",
    difficulty: "Easy",
    statement: "Read n and print the sum of all integers from 1 to n using a loop.",
    time_limit_ms: 2000,
    memory_mb: 256,
    starter: `#include <bits/stdc++.h>
using namespace std;

int main() {
    int n;
    cin >> n;
    int total = 0;
    for (int i = 1; i <= n; i++) {
        total = total + i;
    }
    cout << total << endl;
    return 0;
}
`,
    tests: [
      { input: "5\n", expected: "15\n" },
      { input: "1\n", expected: "1\n" },
    ],
  },
  {
    id: "max-of-array",
    title: "Maximum of an Array",
    difficulty: "Easy",
    statement:
      "First line: n. Second line: n integers. Print the largest value. A good first trace: watch the running maximum update.",
    time_limit_ms: 2000,
    memory_mb: 256,
    starter: `#include <bits/stdc++.h>
using namespace std;

int main() {
    int n;
    cin >> n;
    vector<int> a(n);
    for (int i = 0; i < n; i++) cin >> a[i];
    int best = a[0];
    for (int i = 1; i < n; i++) {
        if (a[i] > best) best = a[i];
    }
    cout << best << endl;
    return 0;
}
`,
    tests: [
      { input: "5\n3 9 2 7 4\n", expected: "9\n" },
      { input: "3\n-5 -2 -9\n", expected: "-2\n" },
    ],
  },
  {
    id: "factorial-recursive",
    title: "Factorial (Recursive)",
    difficulty: "Medium",
    statement:
      "Read n (0 <= n <= 12) and print n! using recursion. The call stack panel shows frames stacking then unwinding.",
    time_limit_ms: 2000,
    memory_mb: 256,
    starter: `#include <bits/stdc++.h>
using namespace std;

long long fact(int n) {
    if (n <= 1) return 1;
    return n * fact(n - 1);
}

int main() {
    int n;
    cin >> n;
    cout << fact(n) << endl;
    return 0;
}
`,
    tests: [
      { input: "5\n", expected: "120\n" },
      { input: "0\n", expected: "1\n" },
    ],
  },
  {
    id: "prime-check",
    title: "Prime Check",
    difficulty: "Medium",
    statement: "Read n and print \"YES\" if it is prime, otherwise \"NO\".",
    time_limit_ms: 2000,
    memory_mb: 256,
    starter: `#include <bits/stdc++.h>
using namespace std;

int main() {
    int n;
    cin >> n;
    bool prime = n >= 2;
    for (int d = 2; d * d <= n; d++) {
        if (n % d == 0) {
            prime = false;
            break;
        }
    }
    if (prime) cout << "YES" << endl;
    else cout << "NO" << endl;
    return 0;
}
`,
    tests: [
      { input: "13\n", expected: "YES\n" },
      { input: "12\n", expected: "NO\n" },
    ],
  },
  {
    id: "bubble-sort",
    title: "Bubble Sort",
    difficulty: "Medium",
    statement:
      "First line: n. Second line: n integers. Print them sorted ascending, space separated. The array panel makes each swap visible.",
    time_limit_ms: 2000,
    memory_mb: 256,
    starter: `#include <bits/stdc++.h>
using namespace std;

int main() {
    int n;
    cin >> n;
    vector<int> a(n);
    for (int i = 0; i < n; i++) cin >> a[i];
    for (int i = 0; i < n; i++) {
        for (int j = 0; j < n - 1 - i; j++) {
            if (a[j] > a[j + 1]) {
                int tmp = a[j];
                a[j] = a[j + 1];
                a[j + 1] = tmp;
            }
        }
    }
    for (int i = 0; i < n; i++) {
        cout << a[i];
        if (i < n - 1) cout << ' ';
    }
    cout << endl;
    return 0;
}
`,
    tests: [
      { input: "5\n5 1 4 2 8\n", expected: "1 2 4 5 8\n" },
      { input: "3\n3 2 1\n", expected: "1 2 3\n" },
    ],
  },
  {
    id: "gcd-euclid",
    title: "GCD (Euclid, Recursive)",
    difficulty: "Hard",
    statement:
      "Read two integers a and b and print their greatest common divisor using the recursive Euclidean algorithm.",
    time_limit_ms: 2000,
    memory_mb: 256,
    starter: `#include <bits/stdc++.h>
using namespace std;

int gcd2(int a, int b) {
    if (b == 0) return a;
    return gcd2(b, a % b);
}

int main() {
    int a, b;
    cin >> a >> b;
    cout << gcd2(a, b) << endl;
    return 0;
}
`,
    tests: [
      { input: "48 18\n", expected: "6\n" },
      { input: "17 5\n", expected: "1\n" },
    ],
  },
  {
    id: "count-frequency",
    title: "Most Frequent Value",
    difficulty: "Hard",
    statement:
      "First line: n. Second line: n integers. Print the value that appears most often; on a tie print the smallest such value.",
    time_limit_ms: 2000,
    memory_mb: 256,
    starter: `#include <bits/stdc++.h>
using namespace std;

int main() {
    int n;
    cin >> n;
    vector<int> a(n);
    for (int i = 0; i < n; i++) cin >> a[i];
    int best = a[0];
    int bestCount = 0;
    for (int i = 0; i < n; i++) {
        int c = 0;
        for (int j = 0; j < n; j++) {
            if (a[j] == a[i]) c = c + 1;
        }
        if (c > bestCount || (c == bestCount && a[i] < best)) {
            bestCount = c;
            best = a[i];
        }
    }
    cout << best << endl;
    return 0;
}
`,
    tests: [
      { input: "6\n1 3 3 2 2 3\n", expected: "3\n" },
      { input: "4\n4 4 2 2\n", expected: "2\n" },
    ],
  },
];

