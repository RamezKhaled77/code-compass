# Code Compass — Architecture

Tech stack, folder structure, request flows, API contract, and the sandbox
security model. Written from the current code, not from the original brief.

---

## 1. Tech stack

### Backend (`backend/`)
| Piece | Choice | Version (pinned in `requirements*.txt` / Dockerfile) |
| --- | --- | --- |
| Web framework | **FastAPI** | 0.115.6 |
| ASGI server | **uvicorn** (`uvicorn[standard]`) | 0.34.0 |
| Validation | **Pydantic** | 2.10.4 |
| Sandbox runner | **Docker** CLI (host daemon) | any modern Docker (29.x tested) |
| Compiler | **g++** inside the sandbox image | bookworm-slim (Debian 12) |
| Tracer | **gdb** + **pygdbmi** inside the sandbox image | pygdbmi 0.11.0.0 |
| Storage | **SQLite** (`std` `sqlite3`) | `backend/cpjudge.db` |
| Tests | **pytest** (+ **httpx**) | pytest 9.1.1, httpx 0.28.1 |
| Runtime | Python | 3.12 |

### Frontend (`src/`)
| Piece | Package |
| --- | --- |
| Language / runtime | TypeScript 5.8, React 19.2 |
| App framework / dev server | Next.js 16.5.1 (App Router, `next.config.ts`) |
| Styling / UI primitives | Tailwind CSS 4.2.1 via `@tailwindcss/postcss` 4.3.5 (`postcss.config.mjs`), Radix UI primitives, `class-variance-authority`, `tw-animate-css`, shadcn/ui components (`components.json`, RSC mode) |
| Code editor | `@monaco-editor/react` 4.7.0 |
| Toasts | `sonner` 2.0.7 |
| Icons | `lucide-react` 0.575.0 |
| Validation | `zod` 3.24.2 |

---

## 2. Folder structure

```
code-compass/
├── AGENTS.md                     project/agent operating notes (no git-history rewrites)
├── README.md                     ORIGINAL Lovable-era product brief (partially stale, see PROJECT_OVERVIEW §5)
├── package.json / pnpm-lock.yaml frontend manifest + scripts (pnpm package manager)
├── next.config.ts                Next.js config; /api/:path* rewrite to BACKEND_URL ?? http://localhost:8000
├── postcss.config.mjs            Tailwind v4 via @tailwindcss/postcss
├── tsconfig.json                 strict TS settings; path alias "@/*" → "./src/*"
├── components.json / eslint.config.js / .prettier*    tooling config (shadcn RSC; eslint-config-next)
└── backend/
    ├── requirements*.txt         runtime (fastapi/uvicorn/pydantic) + dev (pytest/httpx) deps
    ├── pytest.ini                testpaths; `docker` and `slow` markers
    ├── Dockerfile.api            API image (python:3.12-slim + docker.io CLI)
    ├── docker-compose.yml        run API as a container that shells to the host daemon
    ├── README.md                 current, authoritative backend doc + error-policy table
    ├── app/
    │   ├── main.py               FastAPI app: routes, middleware, error policy, judge/trace handlers
    │   ├── problems.py           built-in problems (13) + SQLite schema/seeding + queries
    │   └── sandbox.py            _docker/_local exec, rlimits, Workspace, compile/run/trace
    ├── runner/
    │   ├── Dockerfile            sandbox image (g++ + gdb + python3 + pygdbmi, USER runner)
    │   └── trace_runner.py       gdb-MI stepper → JSON steps (runs inside the container)
    ├── cpjudge.db                SQLite datastore (created on first boot)
    └── tests/
        ├── conftest.py           throwaway CPJUDGE_DB env + Docker-detection/skip hook
        ├── helpers.py            request builders + shared C++ snippets
        ├── test_http_policy.py   status-code contract, body limits, local gate
        ├── test_judge_logic.py   verdict mapping (sandbox stubbed)
        ├── test_judge_docker.py  real-Docker judge: 13 built-ins, stdin, masking, TLE/RE
        ├── test_tracer.py        gdb tracer semantics (recursion, shadows, maps, indexes)
        └── test_sandbox_isolation.py   slow security probes (network none, OOM)
src/
├── app/                          Next.js App Router (thin shells only)
│   ├── layout.tsx / globals.css  root layout + global styles/fonts
│   ├── page.tsx                  / — renders JudgeContainer via features/judge
│   ├── problems/page.tsx         /problems — renders ProblemsContainer via features/problems
│   └── error.tsx / global-error.tsx / not-found.tsx   route error / 404 states
├── features/
│   ├── judge/                    judging + tracing feature
│   │   ├── api.ts                typed API client + engine facade (backend vs browser)
│   │   ├── hooks/useJudge.ts     judge/trace state, backend health check, persistence, shortcuts
│   │   ├── components/           JudgeContainer + problem-sidebar/, trace-player/,
│   │   │                         verdict-panel/, workspace/, BackendDialog, EngineBadge, ...
│   │   ├── constants.ts / problems-data.ts / shortcuts.ts / types.ts / utils.ts
│   │   └── index.ts              public surface (JudgeContainer)
│   └── problems/                 custom-problem authoring feature
│       ├── hooks/useProblemAuthor.ts
│       ├── components/           ProblemsContainer + problem-editor/, saved-problems/
│       ├── constants.ts / utils.ts
│       └── index.ts              public surface (ProblemsContainer)
├── services/
│   └── api.ts                    base fetch wrapper, ApiError, backend URL resolution
└── shared/
    ├── components/
    │   ├── ui/                   ~40 shadcn-style Radix primitives (button, dialog, tabs, …)
    │   ├── code-editor/          CodeEditorContainer / MonacoEditor + theme toggle
    │   └── error/ErrorFallback.tsx
    ├── hooks/use-mobile.tsx
    ├── lib/
    │   ├── cpp-interpreter.ts    in-browser C++ interpreter (Judge + Trace fallback)
    │   └── custom-problems.ts    localStorage CRUD + import/export for problem authoring
    ├── types/cp.ts               shared TS types (Verdict, TraceStep, TraceArray, …)
    └── utils.ts                  class-name + small helpers
```

---

## 3. Request flows

### Judge — end-to-end
1. **Frontend** (`src/app/page.tsx` → `src/features/judge/components/JudgeContainer.tsx`)
   requests a problem and reads the user's code from the Monaco editor.
2. **Engine selection** (`src/features/judge/api.ts::engine.submit`): if the
   backend path is healthy (same-origin `/api` proxy or `cpjudge.backend-url`
   localStorage override), go to step 3; otherwise the **browser interpreter**
   (`src/shared/lib/cpp-interpreter.ts::judgeCode`) runs the code in JS and
   returns a `SubmissionResponse` — code never leaves the tab.
3. **POST /api/submissions** `{code, problem_id, starter?, tests?}`. Pydantic
   validates shape (422). For `custom-*` problems, `_validate_custom_tests`
   enforces count/size/range caps (400) **before** any compilation.
4. `main.py::_judge` acquires the asyncio semaphore, creates a `Workspace`
   (temp dir with `main.cpp`).
5. **Compile** — `compile_cpp` runs `g++ -std=c++17 -g -O0
   -fno-omit-frame-pointer main.cpp -o prog` **inside** a network-less,
   resource-limited container (`sandbox.py::_docker`). Failure → HTTP 200 with
   `verdict: "CE"` + compiler stderr.
6. **Run** — for each test case, `run_binary` runs `timeout … ./prog` in the
   container feeding `test.input` on stdin; compares normalized stdout to
   `test.expected` → AC/WA/TLE/RE. Of several failing results the **first**
   non-AC becomes the overall verdict.
7. **Response** — HTTP 200 `{verdict, compiler_output, results[]}`; hidden
   tests have their `input`/`expected`/`actual` masked to `null`.
8. **Frontend** renders the verdict panel (`verdict-panel/VerdictPanelContainer.tsx`:
   verdict badge, pass count, per-test rows, WA diff) plus an `EngineBadge`
   showing which engine ran it.

### Trace — end-to-end
1. **Frontend** collects code + input (`src/features/judge/api.ts::engine.trace`);
   engine selection as above — browser fallback uses
   `src/shared/lib/cpp-interpreter.ts::traceCode`.
2. **POST /api/trace** `{code, input, max_steps}` (clamped to
   `CPJUDGE_MAX_STEPS`).
3. Handler compiles as in the judge flow (compile error → `verdict:"CE"`), then
   calls `trace_binary`.
4. `trace_binary` runs the container command
   `timeout … python3 /opt/trace_runner.py /work/prog /work/input.txt
   <max_steps>`. Inside, `trace_runner.py`:
   - starts gdb in MI mode (`gdb --nx --quiet --interpreter=mi3`) on the binary
     at `main` breakpoint;
   - feeds stdin via console `run < input.txt > stdout.txt` (the portable way);
   - for each step extracts locals, call stack, data structures, and the exact
     `array_accesses` from the current source line;
   - emits JSON `{steps[], truncated, stdout}`.
5. **Response** — HTTP 200 `TraceResponse` (`steps[]`, `truncated`, `stdout`,
   `source`, `compiler_output`).
6. **Frontend** stores the trace (+ `source` + `engine` + `problemTitle`) in
   `sessionStorage` for reload persistence, then `TracePlayerContainer`
   (`src/features/judge/components/trace-player/`) renders it:
   scrubber/playback, source highlighting, Variables/Call Stack/Data Structures
   tabs. `DataStructuresPanel` highlights the exact accessed index and renders
   maps/sets/stacks properly from `indexable`/`keys`.
---

## 4. Data model / API contract

### Storage (`backend/app/problems.py`)
- `problems(id PK, title, difficulty, statement, starter, time_limit_ms, memory_mb)`
- `tests(id, problem_id FK, input, expected, hidden)`
- `submissions(id, problem_id, code, verdict, results JSON, created_at)`
- Seeded on boot from `BUILTIN` (13 problems: sum-two, reverse-array,
  fib-recursive, binary-search, two-sum, … most-frequent-value).

### Endpoints (`backend/app/main.py`)
| Endpoint | Method | Request | Response |
| --- | --- | --- | --- |
| `/api/health` | GET | — | `{"ok": true}` |
| `/api/problems` | GET | — | `Problem[]` (public fields, no hidden tests) |
| `/api/problems/{id}` | GET | — | `Problem` + **public** tests (hidden omitted) |
| `/api/submissions` | POST | `{code, problem_id, starter?, tests?}` | `{verdict, compiler_output, results[]}` |
| `/api/trace` | POST | `{code, input, max_steps}` | `{steps[], truncated, stdout, error?, source, compiler_output}` |

### Error body shape
Every non-2xx is `{"detail": "..."}` (422's detail is FastAPI's array form).
See `PROJECT_OVERVIEW.md §4` for the full status-code table.

### Trace step shape (`src/shared/types/cp.ts`)
```ts
step = {
  step: number; line: number; function: string;
  locals: { name, type, value }[];
  stack: { function, line|null }[];
  arrays: { name, type, values[], indexable?, keys? }[];
  array_accesses?: { array, index, expr }[];
}
```
---

## 5. Sandbox security model (why each flag exists)

All flags below are from `backend/app/sandbox.py::_docker` (current code):

| Flag | Effect / why it matters |
| --- | --- |
| `docker run -i` | Attaches stdin so the program can read it — without it, `cin`/`getline` hit EOF immediately and programs read garbage (the `-i` bug). |
| `--rm` | Removes the container after each run; nothing persists between requests. |
| `--network none` | No network devices at all — submitted code cannot make outbound connections (verified by `test_sandbox_isolation.py`). |
| `--memory <N>m --memory-swap <N>m` | Hard cgroup memory cap (and no swap escape) per submitted process; oversized allocations get OOM-killed (verified). |
| `--cpus 1` | Bounds CPU so one submission can't hog a whole host. |
| `--pids-limit 128` | Caps process/fork count — stops fork-bomb style abuse. |
| `--cap-drop ALL` | Strips all Linux capabilities from the container. |
| `--security-opt no-new-privileges` | Prevents gaining any privilege ever (no setuid tricks). |
| `--read-only` | Root filesystem is read-only — submitted code can't modify the image. |
| `--tmpfs /tmp:rw,size=32m,noexec` | Isolated 32 MB scratch space that cannot execute code. |
| `-v <workdir>:/work -w /work` | Only the submission's temp dir is mounted/writable; code runs there. |
| sandbox image `USER runner` | Unprivileged, `nologin` user (not root) executes everything. |

On top of the container: the API shells to the host daemon with exactly these
flags, deletes the `Workspace` temp dir after every request, and every trace
runs inside the same sandbox (the trace_runner is not trusted on the host). No
compile, run, or trace ever happens on the host in Docker mode.