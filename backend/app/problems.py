"""Built-in problems + SQLite storage (schema created on first boot)."""
from __future__ import annotations

import json
import os
import sqlite3

DB_PATH = os.environ.get("CPJUDGE_DB", os.path.join(os.path.dirname(__file__), "..", "cpjudge.db"))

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
]


def connect() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    with connect() as conn:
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
            """
        )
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
    with connect() as conn:
        rows = conn.execute("SELECT * FROM problems").fetchall()
    order = [p["id"] for p in BUILTIN]
    out = [dict(r) for r in rows]
    out.sort(key=lambda r: order.index(r["id"]) if r["id"] in order else 99)
    return out


def get_problem(problem_id: str, include_hidden: bool = False) -> dict | None:
    with connect() as conn:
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


def save_submission(problem_id: str, code: str, verdict: str, results: list[dict]) -> int:
    with connect() as conn:
        cur = conn.execute(
            "INSERT INTO submissions (problem_id,code,verdict,results) VALUES (?,?,?,?)",
            (problem_id, code, verdict, json.dumps(results)),
        )
        return int(cur.lastrowid)
