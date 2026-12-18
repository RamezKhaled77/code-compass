"""Built-in problems + SQLite storage (schema created on first boot)."""
from __future__ import annotations

import json

from .db import DB_PATH, connect, connection, ensure_column

BUILTIN = [
    {
        "id": "sum-two",
        "title": "Sum of Two Numbers",
        "difficulty": "Easy",
        "statement": "Read two integers a and b from stdin and print their sum.",
        "time_limit_ms": 2000,
        "memory_mb": 256,
        "starter": "#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    int a, b;\n    cin >> a >> b;\n    cout << a + b << endl;\n    return 0;\n}\n",
        "tests": [
            {"input": "2 3\n", "expected": "5\n", "hidden": False},
            {"input": "-10 4\n", "expected": "-6\n", "hidden": False},
            {"input": "1000000 2000000\n", "expected": "3000000\n", "hidden": True},
        ],
    },
    {
        "id": "reverse-array",
        "title": "Reverse an Array",
        "difficulty": "Easy",
        "statement": "First line: n. Second line: n integers. Print them reversed, space separated.",
        "time_limit_ms": 2000,
        "memory_mb": 256,
        "starter": "#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    int n;\n    cin >> n;\n    vector<int> a(n);\n    for (int i = 0; i < n; i++) cin >> a[i];\n    for (int i = n - 1; i >= 0; i--) {\n        cout << a[i];\n        if (i) cout << ' ';\n    }\n    cout << endl;\n    return 0;\n}\n",
        "tests": [
            {"input": "5\n1 2 3 4 5\n", "expected": "5 4 3 2 1\n", "hidden": False},
            {"input": "1\n42\n", "expected": "42\n", "hidden": False},
        ],
    },
    {
        "id": "fib-recursive",
        "title": "Fibonacci (Recursive)",
        "difficulty": "Medium",
        "statement": "Read n (0 <= n <= 25) and print the n-th Fibonacci number using recursion. Great for watching the call stack grow and shrink in Trace mode.",
        "time_limit_ms": 2000,
        "memory_mb": 256,
        "starter": "#include <bits/stdc++.h>\nusing namespace std;\n\nint fib(int n) {\n    if (n < 2) return n;\n    return fib(n - 1) + fib(n - 2);\n}\n\nint main() {\n    int n;\n    cin >> n;\n    cout << fib(n) << endl;\n    return 0;\n}\n",
        "tests": [
            {"input": "5\n", "expected": "5\n", "hidden": False},
            {"input": "10\n", "expected": "55\n", "hidden": False},
            {"input": "0\n", "expected": "0\n", "hidden": True},
        ],
    },
    {
        "id": "binary-search",
        "title": "Binary Search",
        "difficulty": "Medium",
        "statement": "First line: n and target. Second line: n sorted integers. Print the 0-based index of target, or -1.",
        "time_limit_ms": 2000,
        "memory_mb": 256,
        "starter": "#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    int n, target;\n    cin >> n >> target;\n    vector<int> a(n);\n    for (int i = 0; i < n; i++) cin >> a[i];\n    int lo = 0, hi = n - 1, ans = -1;\n    while (lo <= hi) {\n        int mid = (lo + hi) / 2;\n        if (a[mid] == target) { ans = mid; break; }\n        if (a[mid] < target) lo = mid + 1; else hi = mid - 1;\n    }\n    cout << ans << endl;\n    return 0;\n}\n",
        "tests": [
            {"input": "6 7\n1 3 5 7 9 11\n", "expected": "3\n", "hidden": False},
            {"input": "5 4\n1 2 3 5 6\n", "expected": "-1\n", "hidden": False},
        ],
    },
    {
        "id": "two-sum",
        "title": "Two Sum (Hash Map)",
        "difficulty": "Hard",
        "statement": "First line: n and target. Second line: n integers. Print the two 0-based indices (ascending) whose values sum to target, or -1 -1.",
        "time_limit_ms": 2000,
        "memory_mb": 256,
        "starter": "#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    int n, target;\n    cin >> n >> target;\n    vector<int> a(n);\n    for (int i = 0; i < n; i++) cin >> a[i];\n    unordered_map<int,int> seen;\n    for (int i = 0; i < n; i++) {\n        auto it = seen.find(target - a[i]);\n        if (it != seen.end()) { cout << it->second << ' ' << i << endl; return 0; }\n        seen[a[i]] = i;\n    }\n    cout << \"-1 -1\" << endl;\n    return 0;\n}\n",
        "tests": [
            {"input": "4 9\n2 7 11 15\n", "expected": "0 1\n", "hidden": False},
            {"input": "3 100\n1 2 3\n", "expected": "-1 -1\n", "hidden": False},
        ],
    },
    {"id": "even-odd",
        "title": "Even or Odd",
        "difficulty": "Easy",
        "statement": "Read an integer n and print \"Even\" if it is even, otherwise \"Odd\".",
        "time_limit_ms": 2000,
        "memory_mb": 256,
        "starter": "#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    int n;\n    cin >> n;\n    if (n % 2 == 0) cout << \"Even\" << endl;\n    else cout << \"Odd\" << endl;\n    return 0;\n}\n",
        "tests": [
            {"input": "4\n", "expected": "Even\n", "hidden": False},
            {"input": "7\n", "expected": "Odd\n", "hidden": False},
        ],
    },
    {"id": "sum-to-n",
        "title": "Sum from 1 to N",
        "difficulty": "Easy",
        "statement": "Read n and print the sum of all integers from 1 to n using a loop.",
        "time_limit_ms": 2000,
        "memory_mb": 256,
        "starter": "#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    int n;\n    cin >> n;\n    int total = 0;\n    for (int i = 1; i <= n; i++) {\n        total = total + i;\n    }\n    cout << total << endl;\n    return 0;\n}\n",
        "tests": [
            {"input": "5\n", "expected": "15\n", "hidden": False},
            {"input": "1\n", "expected": "1\n", "hidden": False},
        ],
    },
    {"id": "max-of-array",
        "title": "Maximum of an Array",
        "difficulty": "Easy",
        "statement":
          "First line: n. Second line: n integers. Print the largest value. A good first trace: watch the running maximum update.",
        "time_limit_ms": 2000,
        "memory_mb": 256,
        "starter": "#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    int n;\n    cin >> n;\n    vector<int> a(n);\n    for (int i = 0; i < n; i++) cin >> a[i];\n    int best = a[0];\n    for (int i = 1; i < n; i++) {\n        if (a[i] > best) best = a[i];\n    }\n    cout << best << endl;\n    return 0;\n}\n",
        "tests": [
            {"input": "5\n3 9 2 7 4\n", "expected": "9\n", "hidden": False},
            {"input": "3\n-5 -2 -9\n", "expected": "-2\n", "hidden": False},
        ],
    },
    {"id": "factorial-recursive",
        "title": "Factorial (Recursive)",
        "difficulty": "Medium",
        "statement":
          "Read n (0 <= n <= 12) and print n! using recursion. The call stack panel shows frames stacking then unwinding.",
        "time_limit_ms": 2000,
        "memory_mb": 256,
        "starter": "#include <bits/stdc++.h>\nusing namespace std;\n\nlong long fact(int n) {\n    if (n <= 1) return 1;\n    return n * fact(n - 1);\n}\n\nint main() {\n    int n;\n    cin >> n;\n    cout << fact(n) << endl;\n    return 0;\n}\n",
        "tests": [
            {"input": "5\n", "expected": "120\n", "hidden": False},
            {"input": "0\n", "expected": "1\n", "hidden": False},
        ],
    },
    {"id": "prime-check",
        "title": "Prime Check",
        "difficulty": "Medium",
        "statement": "Read n and print \"YES\" if it is prime, otherwise \"NO\".",
        "time_limit_ms": 2000,
        "memory_mb": 256,
        "starter": "#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    int n;\n    cin >> n;\n    bool prime = n >= 2;\n    for (int d = 2; d * d <= n; d++) {\n        if (n % d == 0) {\n            prime = false;\n            break;\n        }\n    }\n    if (prime) cout << \"YES\" << endl;\n    else cout << \"NO\" << endl;\n    return 0;\n}\n",
        "tests": [
            {"input": "13\n", "expected": "YES\n", "hidden": False},
            {"input": "12\n", "expected": "NO\n", "hidden": False},
        ],
    },
    {"id": "bubble-sort",
        "title": "Bubble Sort",
        "difficulty": "Medium",
        "statement":
          "First line: n. Second line: n integers. Print them sorted ascending, space separated. The array panel makes each swap visible.",
        "time_limit_ms": 2000,
        "memory_mb": 256,
        "starter": "#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    int n;\n    cin >> n;\n    vector<int> a(n);\n    for (int i = 0; i < n; i++) cin >> a[i];\n    for (int i = 0; i < n; i++) {\n        for (int j = 0; j < n - 1 - i; j++) {\n            if (a[j] > a[j + 1]) {\n                int tmp = a[j];\n                a[j] = a[j + 1];\n                a[j + 1] = tmp;\n            }\n        }\n    }\n    for (int i = 0; i < n; i++) {\n        cout << a[i];\n        if (i < n - 1) cout << ' ';\n    }\n    cout << endl;\n    return 0;\n}\n",
        "tests": [
            {"input": "5\n5 1 4 2 8\n", "expected": "1 2 4 5 8\n", "hidden": False},
            {"input": "3\n3 2 1\n", "expected": "1 2 3\n", "hidden": False},
        ],
    },
    {"id": "gcd-euclid",
        "title": "GCD (Euclid, Recursive)",
        "difficulty": "Hard",
        "statement":
          "Read two integers a and b and print their greatest common divisor using the recursive Euclidean algorithm.",
        "time_limit_ms": 2000,
        "memory_mb": 256,
        "starter": "#include <bits/stdc++.h>\nusing namespace std;\n\nint gcd2(int a, int b) {\n    if (b == 0) return a;\n    return gcd2(b, a % b);\n}\n\nint main() {\n    int a, b;\n    cin >> a >> b;\n    cout << gcd2(a, b) << endl;\n    return 0;\n}\n",
        "tests": [
            {"input": "48 18\n", "expected": "6\n", "hidden": False},
            {"input": "17 5\n", "expected": "1\n", "hidden": False},
        ],
    },
    {"id": "count-frequency",
        "title": "Most Frequent Value",
        "difficulty": "Hard",
        "statement":
          "First line: n. Second line: n integers. Print the value that appears most often; on a tie print the smallest such value.",
        "time_limit_ms": 2000,
        "memory_mb": 256,
        "starter": "#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    int n;\n    cin >> n;\n    vector<int> a(n);\n    for (int i = 0; i < n; i++) cin >> a[i];\n    int best = a[0];\n    int bestCount = 0;\n    for (int i = 0; i < n; i++) {\n        int c = 0;\n        for (int j = 0; j < n; j++) {\n            if (a[j] == a[i]) c = c + 1;\n        }\n        if (c > bestCount || (c == bestCount && a[i] < best)) {\n            bestCount = c;\n            best = a[i];\n        }\n    }\n    cout << best << endl;\n    return 0;\n}\n",
        "tests": [
            {"input": "6\n1 3 3 2 2 3\n", "expected": "3\n", "hidden": False},
            {"input": "4\n4 4 2 2\n", "expected": "2\n", "hidden": False},
        ],
    },
]


def init_db() -> None:
    with connection() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS problems (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                difficulty TEXT NOT NULL,
                statement TEXT NOT NULL,
                starter TEXT NOT NULL,
                time_limit_ms INTEGER NOT NULL,
                memory_mb INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS tests (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                problem_id TEXT NOT NULL REFERENCES problems(id),
                input TEXT NOT NULL,
                expected TEXT NOT NULL,
                hidden INTEGER NOT NULL DEFAULT 0
            );
            CREATE TABLE IF NOT EXISTS submissions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                problem_id TEXT NOT NULL,
                code TEXT NOT NULL,
                verdict TEXT NOT NULL,
                results TEXT NOT NULL,
                created_at TEXT NOT NULL DEFAULT (datetime('now'))
            );
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT NOT NULL,
                username_lower TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                created_at TEXT NOT NULL DEFAULT (datetime('now'))
            );
            CREATE TABLE IF NOT EXISTS sessions (
                token_hash TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                created_at TEXT NOT NULL DEFAULT (datetime('now')),
                expires_at TEXT NOT NULL,
                last_seen_at TEXT NOT NULL DEFAULT (datetime('now'))
            );
            CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
            """
        )
        # No FK here by design: submission attribution survives user deletion.
        ensure_column(conn, "submissions", "user_id", "INTEGER NULL")
        ensure_column(conn, "users", "recovery_code_hash", "TEXT")
        for p in BUILTIN:
            conn.execute(
                "INSERT OR REPLACE INTO problems (id,title,difficulty,statement,starter,time_limit_ms,memory_mb)"
                " VALUES (?,?,?,?,?,?,?)",
                (p["id"], p["title"], p["difficulty"], p["statement"], p["starter"],
                 p["time_limit_ms"], p["memory_mb"]),
            )
            conn.execute("DELETE FROM tests WHERE problem_id = ?", (p["id"],))
            for t in p["tests"]:
                conn.execute(
                    "INSERT INTO tests (problem_id,input,expected,hidden) VALUES (?,?,?,?)",
                    (p["id"], t["input"], t["expected"], int(t["hidden"])),
                )


def list_problems() -> list[dict]:
    with connection() as conn:
        rows = conn.execute("SELECT * FROM problems").fetchall()
    order = [p["id"] for p in BUILTIN]
    out = [dict(r) for r in rows]
    out.sort(key=lambda r: order.index(r["id"]) if r["id"] in order else 99)
    return out


def get_problem(problem_id: str, include_hidden: bool = False) -> dict | None:
    with connection() as conn:
        row = conn.execute("SELECT * FROM problems WHERE id = ?", (problem_id,)).fetchone()
        if not row:
            return None
        q = "SELECT input,expected,hidden FROM tests WHERE problem_id = ?"
        if not include_hidden:
            q += " AND hidden = 0"
        tests = [dict(t) for t in conn.execute(q, (problem_id,)).fetchall()]
    problem = dict(row)
    problem["tests"] = tests
    return problem


def save_submission(
    problem_id: str,
    code: str,
    verdict: str,
    results: list[dict],
    user_id: int | None = None,
) -> int:
    with connection() as conn:
        cur = conn.execute(
            "INSERT INTO submissions (problem_id,code,verdict,results,user_id) VALUES (?,?,?,?,?)",
            (problem_id, code, verdict, json.dumps(results), user_id),
        )
        return int(cur.lastrowid)
