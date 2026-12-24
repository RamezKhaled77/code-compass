# Code Compass

**CP Judge & Visual Tracer for C++.** Code Compass lets competitive programmers judge C++ solutions against test cases (`AC` / `WA` / `TLE` / `RE` / `CE`) and trace execution step by step in an interactive player (current line, locals, call stack including recursion, arrays/vectors and index accesses). It is a real execution engine, not a toy interpreter: submissions compile with `g++` and run/trace under `gdb` inside a throwaway, resource-limited Docker container. Custom problems can be authored in the browser, and a built-in approximate JavaScript interpreter (`src/shared/lib/cpp-interpreter.ts`) keeps judge/trace usable without a backend (always labeled "Approximate — browser engine").

A **daily competition** turns practice into a ladder: three C++ levels gated by timed qualification quizzes, one question per level per day, points for correctness and speed, and an all-time/weekly leaderboard. It requires an account and the backend sandbox (no browser-engine fallback).

## Community

Open `/community` to browse public Trace Threads. Sign in to ask a question, comment, vote, report content, or accept an answer on your own thread. To share from the Workbench, use **Share to community** in the trace player or after a non-accepted verdict. The composer opens with the captured code and problem, and can attach a trace produced by the backend.

Shared traces are public, user-submitted snapshots. The thread replays the stored steps without running the code. Community badges appear next to author names and in the account menu.

## Tech stack

- **Frontend** (`src/`): Next.js 16.5.1 (App Router) + React 19 + TypeScript 5.8; Tailwind CSS v4 via `@tailwindcss/postcss` (`postcss.config.mjs`); shadcn/ui + Radix primitives (`components.json`, RSC mode); Monaco editor via `@monaco-editor/react`.
- **Backend** (`backend/`): FastAPI 0.115.6 + uvicorn 0.34.0 + Pydantic 2.10.4; SQLite storage via Python's stdlib `sqlite3` (`backend/cpjudge.db`).
- **Authentication**: username/password accounts using stdlib `hashlib.scrypt` and SQLite-backed sessions; no new runtime dependencies.
- **Execution / tracing**: the `cpjudge-runner` Docker sandbox image (`backend/runner/`) with `g++` (`-std=c++17 -g -O0 -fno-omit-frame-pointer`), `gdb` in MI mode, and `python3` + `pygdbmi` 0.11.0.0.
- **Package manager**: pnpm — `pnpm-lock.yaml` is the only lockfile; run `corepack enable` if pnpm is not installed.
- **Tests**: pytest 9.1.1 + httpx 0.28.1 (`backend/requirements-dev.txt`).

## Quick start

### Prerequisites

- Node.js 20+
- pnpm (`corepack enable`)
- Python 3.12+
- Docker engine/Desktop running (Linux containers; Docker 20+)
- Host `g++` only for the optional local/unsandboxed backend mode

### 1. Build the sandbox image (once)

```bash
# from repo root
docker build -t cpjudge-runner ./backend/runner
```

`cpjudge-runner` must exist or every compile/run/trace returns 503. The runner bakes `backend/runner/trace_runner.py` into the image at build time — rebuild it after changing anything under `backend/runner/` (see Troubleshooting).

### 2. Start the backend

```bash
cd backend
python -m venv .venv
# Linux/macOS: source .venv/bin/activate
# Windows PowerShell: .venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

- Health check: `http://localhost:8000/api/health` → `{"ok":true}`.
- SQLite DB `backend/cpjudge.db` is created automatically on first boot.
- Docker must be running so the backend can start `cpjudge-runner` containers for judging/tracing.

#### Local / unsandboxed dev mode (optional, double-gated)

**Disables the sandbox.** Runs `g++`/`gdb` directly on the host with rlimits only. Only for environments with no Docker daemon (CI sandboxes, some dev machines). Set **both** env vars:

```bash
CPJUDGE_SANDBOX=local ALLOW_UNSANDBOXED_LOCAL_EXECUTION=true \
  uvicorn app.main:app --port 8000
```

Without the opt-in, the app starts but refuses all compile/run/trace with **503 "Sandboxed execution is unavailable: Docker is required"**. When armed, a loud `!!!!` warning banner is logged at startup. Never use this mode on a machine with untrusted data.

### 3. Start the frontend

```bash
# from repo root
pnpm install     # delete node_modules first if it was previously installed with bun/npm
pnpm dev         # http://localhost:3000
```

The public landing page is at `/`; open the C++ judge workbench at `/judge`.

Production:

```bash
pnpm build
pnpm start
```

Other scripts: `pnpm lint`, `pnpm format`; typecheck has no script — run `pnpm exec tsc --noEmit`.

## Backend connection

By default the frontend uses a **same-origin proxy**: the browser calls `/api/...` and `next.config.ts` rewrites `/api/:path*` to `${process.env.BACKEND_URL ?? "http://localhost:8000"}/api/:path*` on the Next server. `BACKEND_URL` is a server-side env var for the Next server (leave it unset to use `http://localhost:8000`). With the backend on port 8000, no Backend dialog setup is needed.

To connect the browser **directly** to FastAPI instead, open the app, click **Backend**, paste the API base URL (e.g. `http://localhost:8000`) and _Save & test_. The override is stored in `localStorage` (`cpjudge.backend-url`) in that browser only; requests then go straight from the browser to `${base}${path}`, subject to FastAPI CORS (`CPJUDGE_ALLOW_ORIGINS`, default `http://localhost:3000,http://127.0.0.1:3000`). Clear the override to return to the same-origin proxy, which needs no CORS setup. FastAPI sends `Access-Control-Allow-Credentials: true`. For reliable cookie authentication in direct-override mode, set `CPJUDGE_ALLOW_ORIGINS` to the exact frontend origin (comma-separate multiple origins) before starting the backend:

```powershell
$env:CPJUDGE_ALLOW_ORIGINS = "http://localhost:3000"
```

`localhost` and `127.0.0.1` are different origins. The development default allows both local frontend hostnames; if your app uses another hostname or port, add its exact origin to `CPJUDGE_ALLOW_ORIGINS`. Production must set a comma-separated list of explicit frontend origins. Do not use `*` with credentialed browser requests.

Engine selection lives in `src/features/judge/api.ts`: when the backend path is healthy (proxy or direct override), `engine.submit` / `engine.trace` call the API (`engine: "backend"`); otherwise they dynamically import `src/shared/lib/cpp-interpreter.ts` (`engine: "browser"`, approximate). `EngineBadge` shows which engine produced a result.

## Windows / PowerShell notes

- Prerequisites are the same; install examples: `winget install Docker.DockerDesktop`, `winget install OpenJS.NodeJS`, `corepack enable`, Python 3.12+ from python.org. Start Docker Desktop (Linux containers) and wait for "Docker Desktop is running".
- Chain commands with `;`, not `&&` (e.g. `pnpm build; pnpm start`).
- Activate the backend venv with `.venv\Scripts\Activate.ps1`; if `python3` is not on PATH, use `python -m pytest` / `python -m venv`.
- Set env vars with `$env:NAME = "value"`, e.g. `$env:BACKEND_URL = "http://localhost:8000"; pnpm dev`, or `$env:CPJUDGE_SANDBOX = "local"; $env:ALLOW_UNSANDBOXED_LOCAL_EXECUTION = "true"; uvicorn app.main:app --port 8000`.
- `${PWD}` works in volume mounts.

#### Docker Compose alternative (no local venv)

From `backend/`:

```powershell
cd D:\code-compass-main\backend
docker compose up --build
```

This builds `cpjudge-api` from `Dockerfile.api`, maps `8000:8000`, sets `CPJUDGE_IMAGE=cpjudge-runner`, and mounts `/var/run/docker.sock` and `/tmp` (required so the API container can shell to the host Docker daemon and runner bind mounts resolve). The stock image runs `uvicorn` without `--reload`; restart/rebuild after backend code changes.

#### Manual container alternative (no Compose)

From repo root:

```powershell
docker run --rm -p 8000:8000 -v //var/run/docker.sock:/var/run/docker.sock -v /tmp:/tmp -e CPJUDGE_IMAGE=cpjudge-runner cpjudge-api
```

A bare `docker run` without the Docker socket and `/tmp` mounts will return 503 on judging. App code lives at `/srv` (`WORKDIR /srv` in `backend/Dockerfile.api`), not `/app`; mount `/srv` and add `--reload` only if you want live reload.

## Backend tests

Run from `backend/` with the Python venv active:

```bash
pip install -r requirements-dev.txt     # adds pytest + httpx
python -m pytest                       # full suite: 126 tests, ~2.5 min
python -m pytest -m "not docker"       # fast subset: 93 tests, no Docker needed
python -m pytest -m "not slow"         # skip the slow security probes
python -m pytest tests/test_judge_logic.py::test_name -q   # single test
```

- 126 tests collected: 93 `not docker`, 33 Docker-marked (2 of them `slow`).
- Docker-marked tests **skip automatically** (with a reason, not a failure) when the Docker daemon or `cpjudge-runner` image is missing.
- `conftest.py` points `CPJUDGE_DB` at a temp dir before importing the app, so tests never touch the tracked `backend/cpjudge.db`. Pytest may create untracked `backend/tests/__pycache__/` — do not commit it; `backend/cpjudge.db` and existing `__pycache__/*.pyc` are tracked, so avoid churning them.
- `cpjudge-api` installs only `requirements.txt` and copies only `app/` (not tests), so run pytest from a local venv rather than the API container.

## Architecture

### Folder structure

```
code-compass/
├── AGENTS.md                     local agent operating notes (gitignored; no git-history rewrites)
├── README.md                     this consolidated front door (setup, architecture, API contract, troubleshooting)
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
    ├── README.md                 backend-focused notes + API examples
    ├── app/
    │   ├── main.py               FastAPI app: routes, middleware, error policy, judge/trace handlers
    │   ├── db.py                 shared SQLite connection (WAL, busy timeout, FKs) + additive columns
    │   ├── auth.py               scrypt passwords, hashed sessions, rate limiting, auth dependencies
    │   ├── auth_routes.py        auth + admin endpoints and session-cookie handling
    │   ├── competition.py        competition schema, quiz/attempt logic, scoring, leaderboard
    │   ├── competition_data.py   30 competition questions (10 per level) + hidden tests
    │   ├── competition_quiz_data.py  60 qualification MCQs (20 per level)
    │   ├── competition_routes.py competition API routes
    │   ├── concurrency.py        shared asyncio semaphore for sandboxed execution
    │   ├── problems.py           built-in problems (13) + SQLite schema/seeding + queries
    │   └── sandbox.py            _docker/_local exec, rlimits, Workspace, compile/run/trace
    ├── runner/
    │   ├── Dockerfile            sandbox image (g++ + gdb + python3 + pygdbmi, USER runner)
    │   └── trace_runner.py       gdb-MI stepper → JSON steps (runs inside the container)
    ├── cpjudge.db                SQLite datastore (created on first boot)
    └── tests/
        ├── conftest.py           throwaway CPJUDGE_DB env + Docker-detection/skip hook
        ├── helpers.py            request builders + shared C++ snippets
        ├── test_auth.py          auth/recovery/sessions/admin, rate limits, proxy/CORS + ownership
        ├── test_http_policy.py   status-code contract, body limits, local gate
        ├── test_judge_logic.py   verdict mapping (sandbox stubbed)
        ├── test_judge_docker.py  real-Docker judge: 13 built-ins, stdin, masking, TLE/RE
        ├── test_trace_runner.py  deterministic tracer units (delayed gdb-MI records + UTF-8)
        ├── test_tracer.py        gdb tracer semantics (recursion, shadows, maps, indexes)
        └── test_sandbox_isolation.py   slow security probes (network none, OOM)
src/
├── app/                          Next.js App Router (thin shells only)
│   ├── layout.tsx / globals.css  root layout + global styles/fonts
│   ├── page.tsx                  / — public landing page
│   ├── (app)/                    shared sidebar shell (AppShell + collapsible rail)
│   │   ├── layout.tsx            reads the sidebar_state cookie, renders AppShell
│   │   ├── judge/page.tsx        /judge — renders JudgeContainer via features/judge
│   │   ├── problems/page.tsx     /problems — renders ProblemsContainer via features/problems
│   │   ├── visualizer|structures|graph-lab|comparison/page.tsx   learning labs
│   │   └── competition/          /competition, /levels/[level], /quiz/[level], /leaderboard
│   ├── login/page.tsx / register/page.tsx   /login + /register — render auth containers
│   ├── forgot-password/page.tsx  /forgot-password — recovery-code password reset
│   └── error.tsx / global-error.tsx / not-found.tsx   route error / 404 states
├── features/
│   ├── auth/                     username/password sign-in, registration + recovery feature
│   │   ├── components/           auth containers + login/register/recovery forms, recovery-code/
│   │   ├── hooks/                auth-form validation and submission
│   │   ├── constants.ts / types.ts
│   │   └── index.ts              public surface (Login/Register/ForgotPasswordContainer)
│   ├── judge/                    judging + tracing feature
│   │   ├── api.ts                typed API client + engine facade (backend vs browser)
│   │   ├── hooks/useJudge.ts     judge/trace state, backend health check, persistence, shortcuts
│   │   ├── components/           JudgeContainer + problem-sidebar/, trace-player/,
│   │   │                         verdict-panel/, workspace/, BackendDialog, EngineBadge, ...
│   │   ├── constants.ts / problems-data.ts / shortcuts.ts / types.ts / utils.ts
│   │   └── index.ts              public surface (JudgeContainer)
│   ├── problems/                 custom-problem authoring feature
│   │   ├── hooks/useProblemAuthor.ts
│   │   ├── components/           ProblemsContainer + problem-editor/, saved-problems/
│   │   ├── constants.ts / utils.ts
│   │   └── index.ts              public surface (ProblemsContainer)
│   ├── competition/              daily competition feature
│   │   ├── api.ts / types.ts / constants.ts / utils.ts
│   │   ├── hooks/                useCompetitionOverview, useCompetitionLevel, useQuiz, useLeaderboard
│   │   ├── components/           dashboard/, level/, quiz/, leaderboard/, shared/ (stamp, punch strip)
│   │   └── index.ts              public surface (Competition/Level/Quiz/Leaderboard containers)
│   └── visualizer/ structures/ graph-lab/ comparison/   algorithm and data-structure learning labs
├── services/
│   ├── api.ts                    base fetch wrapper, ApiError, backend URL resolution, cookies
│   └── auth.ts                   login/register/recover/logout/me API client
└── shared/
    ├── components/
    │   ├── ui/                   ~40 shadcn-style Radix primitives (button, dialog, tabs, …)
    │   ├── code-editor/          CodeEditorContainer / MonacoEditor + theme toggle
    │   ├── auth/AuthProvider.tsx session bootstrap + AuthSessionContext provider
    │   ├── layout/               BrandMark, AccountMenu, AppShell, AppSidebar, MobileTopBar, navigation
    │   └── error/ErrorFallback.tsx
    ├── hooks/                    use-mobile.tsx, use-session.ts auth context, use-now.ts timers
    ├── lib/
    │   ├── cpp-interpreter.ts    in-browser C++ interpreter (Judge + Trace fallback)
    │   └── custom-problems.ts    localStorage CRUD + import/export for problem authoring
    ├── types/                    cp.ts judge/trace types + auth.ts user/session types
    └── utils.ts                  class-name + small helpers
```

### Judge — end-to-end flow

1. **Frontend** (`src/app/(app)/judge/page.tsx` → `src/features/judge/components/JudgeContainer.tsx`) requests a problem and reads the user's code from the Monaco editor.
2. **Engine selection** (`src/features/judge/api.ts::engine.submit`): if the backend path is healthy (same-origin `/api` proxy or `cpjudge.backend-url` localStorage override), go to step 3; otherwise the **browser interpreter** (`src/shared/lib/cpp-interpreter.ts::judgeCode`) runs the code in JS and returns a `SubmissionResponse` — code never leaves the tab.
3. **POST /api/submissions** `{code, problem_id, starter?, tests?}`. Pydantic validates shape (422). For `custom-*` problems, `_validate_custom_tests` enforces count/size/range caps (400) **before** any compilation.
4. `main.py::_judge` acquires the asyncio semaphore and creates a `Workspace` (temp dir with `main.cpp`).
5. **Compile** — `compile_cpp` runs `g++ -std=c++17 -g -O0 -fno-omit-frame-pointer main.cpp -o prog` **inside** a network-less, resource-limited container (`sandbox.py::_docker`). Failure → HTTP 200 with `verdict: "CE"` + compiler stderr.
6. **Run** — for each test case, `run_binary` runs `timeout … ./prog` in the container feeding `test.input` on stdin; compares normalized stdout to `test.expected` → AC/WA/TLE/RE. Of several failing results the **first** non-AC becomes the overall verdict.
7. **Response** — HTTP 200 `{verdict, compiler_output, results[]}`; hidden tests have their `input`/`expected`/`actual` masked to `null`.
8. **Frontend** renders the verdict panel (`verdict-panel/VerdictPanelContainer.tsx`: verdict badge, pass count, per-test rows, WA diff) plus an `EngineBadge` showing which engine ran it.

### Complexity estimates

Run and Visualize compute a fresh source-based time and auxiliary-space estimate for the submitted C++ code. The same analyzer runs in the browser for built-in problems, saved custom problems, and the playground, with either execution engine. The estimate is attached to the result and remains associated with the traced source when the trace is restored.

The analyzer recognizes counted, multiplicative, square-root, and nested loops, binary searches, container-draining and range loops, and direct, branching, and balanced interval recurrences. It tracks multidimensional vectors and arrays, ordered and unordered maps and sets, priority queues, deques, and lists. Common STL range algorithms use the known container size. Hash-table estimates use worst-case collision bounds, with expected constant-time operations noted separately. Symbols such as `n` and `m` represent input sizes or numeric bounds. Results are upper-bound estimates under standard amortized vector operations and constant-time scalar operations. They do not measure elapsed time or memory. Unsupported constructs and recurrences can produce an Unknown result. Arbitrary C++ complexity cannot be determined exactly from source in general.

The analyzer also recognizes common adjacency-list BFS/DFS forms, parent-only DFS on trees, bounded memoization tables, stateless class methods, captured lambdas and sorting comparators, and acyclic linked-list or tree traversal. Graph traversal estimates assume vertices are marked when enqueued or visited. Parent-only DFS assumes an acyclic tree. Pointer-tree stack space uses `h` for height. Memoized table estimates assume valid nonnegative indices. Stateful classes, arbitrary pointer manipulation, indirect calls and unrecognized traversal shapes can still return Unknown.

Run the analyzer tests with `pnpm test:complexity`.

### Trace — end-to-end flow

1. **Frontend** collects code + input (`src/features/judge/api.ts::engine.trace`); engine selection as above — browser fallback uses `src/shared/lib/cpp-interpreter.ts::traceCode`.
2. **POST /api/trace** `{code, input, max_steps}` (clamped to `CPJUDGE_MAX_STEPS`).
3. Handler compiles as in the judge flow (compile error → `verdict: "CE"`), then calls `trace_binary`.
4. `trace_binary` runs the container command `timeout … python3 /opt/trace_runner.py /work/prog /work/input.txt <max_steps>`. Inside, `trace_runner.py`:
   - starts gdb in MI mode (`gdb --nx --quiet --interpreter=mi3`) on the binary at the `main` breakpoint;
   - feeds stdin via console `run < input.txt > stdout.txt` (the portable way);
   - for each step extracts locals, call stack, data structures, and the exact `array_accesses` from the current source line;
   - emits JSON `{steps[], truncated, stdout}`.
5. **Response** — HTTP 200 `TraceResponse` (`steps[]`, `truncated`, `stdout`, `source`, `compiler_output`).
6. **Frontend** stores the trace (+ `source` + `engine` + `problemTitle`) in `sessionStorage` for reload persistence, then `TracePlayerContainer` (`src/features/judge/components/trace-player/`) renders it: scrubber/playback, source highlighting, Variables/Call Stack/Data Structures tabs. `DataStructuresPanel` highlights the exact accessed index and renders maps/sets/stacks properly from `indexable`/`keys`.

### Data model (`backend/app/problems.py`, `backend/app/db.py`)

- `problems(id PK, title, difficulty, statement, starter, time_limit_ms, memory_mb)`
- `tests(id, problem_id FK, input, expected, hidden)`
- `submissions(id, problem_id, code, verdict, results JSON, created_at, user_id NULL)` — `user_id` is `NULL` for anonymous submissions.
- `users(id, username, username_lower UNIQUE, password_hash, created_at, recovery_code_hash NULL)` — accounts created before recovery shipped have a `NULL` code hash.
- `sessions(token_hash PK, user_id FK, created_at, expires_at, last_seen_at)`
- Problems are seeded on boot from `BUILTIN` (13 problems: sum-two, reverse-array, fib-recursive, binary-search, two-sum, … most-frequent-value). Boot also creates the auth tables and uses additive `ensure_column` migrations to add `submissions.user_id` and `users.recovery_code_hash` to existing databases without dropping rows.
- The shared connection enables foreign keys, a 5000 ms busy timeout, and WAL journaling. WAL can create `backend/cpjudge.db-wal` and `backend/cpjudge.db-shm` beside the database.
- Competition tables (`backend/app/competition.py`): `competition_questions(id, level, position, title, kind, statement, starter, solution, explanation, time_limit_ms, memory_mb, base_points)`, `competition_tests(question_id FK, input, expected, hidden)`, `competition_quiz_questions(id, level, position, prompt, options JSON, correct, explanation)`, `competition_progress(user_id, level, quiz_passed_at)`, `competition_quiz_sessions(id, user_id, level, question_ids JSON, started_at, expires_at, submitted_at, score, passed, answers, attempt_date)`, `competition_attempts(id, user_id, level, question_id, attempt_date, started_at, finished_at, outcome, submissions, failed_submissions, tests_passed, tests_total, points, elapsed_ms)`, and `competition_attempt_submissions(attempt_id FK, code, verdict, compiler_output, results JSON, tests_passed, tests_total, points, created_at)`. Attempts are unique per user/level/day; quiz sessions are unique per user/level/day.

### Endpoints (`backend/app/main.py`, `backend/app/auth_routes.py`, `backend/app/competition_routes.py`)

| Endpoint                                     | Method | Request                                | Success response                                                             | Route-specific errors                                                          |
| -------------------------------------------- | ------ | -------------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `/api/health`                                | GET    | —                                      | **200** `{"ok": true}`                                                       | —                                                                              |
| `/api/problems`                              | GET    | —                                      | **200** `Problem[]` (public fields, no hidden tests)                         | —                                                                              |
| `/api/problems/{id}`                         | GET    | —                                      | **200** `Problem` + **public** tests (hidden omitted)                        | 404 unknown problem                                                            |
| `/api/submissions`                           | POST   | `{code, problem_id, starter?, tests?}` | **200** `{verdict, compiler_output, results[]}`                              | 400 invalid custom tests; 404 unknown problem; 503 sandbox unavailable         |
| `/api/trace`                                 | POST   | `{code, input, max_steps}`             | **200** `{steps[], truncated, stdout, error?, source, compiler_output}`      | 503 sandbox unavailable                                                        |
| `/api/auth/register`                         | POST   | `{username, password}`                 | **201** `{user: {id, username, created_at}, recovery_code}` + session cookie | 400 invalid username/password; 409 username taken; 429 rate limited            |
| `/api/auth/login`                            | POST   | `{username, password}`                 | **200** `{user: {id, username, created_at}}` + session cookie                | 401 invalid credentials; 429 rate limited                                      |
| `/api/auth/recover`                          | POST   | `{username, recovery_code, password}`  | **200** `{user: {id, username, created_at}}` + session cookie                | 400 invalid new password; 401 invalid username/recovery code; 429 rate limited |
| `/api/auth/logout`                           | POST   | —                                      | **200** `{"ok": true}` + cleared cookie                                      | —                                                                              |
| `/api/auth/me`                               | GET    | —                                      | **200** `{user: {id, username, created_at}}`                                 | 401 not signed in                                                              |
| `/api/admin/users`                           | GET    | —                                      | **200** `{users: [{id, username, created_at}, ...]}`                         | 401 not signed in; 403 not an admin                                            |
| `/api/admin/users/{username}/reset-password` | POST   | `{password}`                           | **200** `{"ok": true}`; revokes that user's sessions                         | 400 invalid password; 401 not signed in; 403 not an admin; 404 unknown user    |
| `/api/admin/users/{username}`                | DELETE | —                                      | **200** `{"ok": true}`; deletes the user and their sessions                  | 401 not signed in; 403 not an admin; 404 unknown user                          |
| `/api/competition/overview`                  | GET    | optional session                       | **200** levels, daily reset, stats, top-5 preview                            | —                                                                              |
| `/api/competition/levels/{level}`            | GET    | optional session                       | **200** level detail + per-question status/review                            | 404 unknown level                                                              |
| `/api/competition/quiz/{level}/start`        | POST   | session required                       | **200** quiz session (20 questions, no answers)                              | 401; 403 previous level locked; 409 already qualified                          |
| `/api/competition/quiz/{level}/submit`       | POST   | `{session_id, answers}`                | **200** score, pass flag, per-question results                               | 400 invalid answers; 401; 404 unknown session                                  |
| `/api/competition/levels/{level}/attempt`    | POST   | session required                       | **200** today's attempt (new or resumed)                                     | 401; 403 level locked; 409 no questions left                                   |
| `/api/competition/attempts/{id}`             | GET    | session required                       | **200** attempt state (solution when finished)                               | 401; 404 unknown attempt                                                       |
| `/api/competition/attempts/{id}/submit`      | POST   | `{code}`                               | **200** verdict, results, points, updated attempt                            | 400 submission cap; 401; 404; 503 sandbox unavailable                          |
| `/api/competition/attempts/{id}/reveal`      | POST   | session required                       | **200** attempt with reference solution                                      | 401; 404 unknown attempt                                                       |
| `/api/competition/leaderboard?scope=all      | week`  | GET                                    | optional session                                                             | **200** ranked entries, total competitors, current user                        | 400 invalid scope |

Register, login, and recovery set the session cookie (default name `cpjudge_session`) with `HttpOnly`, `SameSite=Lax`, `Path=/`, and `Secure` when enabled; logout deletes the server-side session and clears the cookie. Registration is the only response that returns the plaintext `recovery_code`. The frontend API client sends cookies with `credentials: "include"`. A valid session attributes `POST /api/submissions` to that user; anonymous submissions retain `user_id=NULL`. Auth and admin responses use `Cache-Control: no-store`.

**Error body shape.** Every non-2xx is `{"detail": "..."}` (422's detail is FastAPI's array form). The table lists route-specific errors; malformed or missing JSON fields can also return 422, oversized bodies 413, and unexpected failures 500. Failing judge verdicts (WA/CE/TLE/RE) are never HTTP errors: they remain **HTTP 200** with the verdict in the body.

### Authentication

Use `/register` to create an account, `/login` to sign in, and `/forgot-password` (linked from the login page) to reset a password with a recovery code. The account menu shows the current user and logout action. Judging and tracing require no account.

- **Passwords** must be 8–128 characters with at least one letter and one digit. They are hashed with stdlib `hashlib.scrypt` (`n=16384`, `r=8`, `p=1`) and a random salt; plaintext passwords are not stored.
- **Usernames** must be 3–20 characters matching `[A-Za-z0-9_]` and are case-insensitively unique. Reserved names are `admin`, `administrator`, `root`, `system`, `support`, `api`, `null`, `undefined`, `leaderboard`, `login`, `register`, `me`, and `user`.
- **Recovery codes** contain 16 characters from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (about 80 bits), displayed as `XXXX-XXXX-XXXX-XXXX`. Registration returns the plaintext code once, and the UI shows it with a copy button before entering the app. The backend uppercases the code, strips non-alphanumerics, and stores only its SHA-256 hash. It is a reusable long-term credential, not a one-time token. Successful recovery updates the password and revokes all existing sessions in one transaction, then issues a fresh session and signs the user in. Unknown usernames, wrong codes, and accounts without a code all return the same 401 `Invalid username or recovery code.` error.
- **Sessions** use a random opaque token in the cookie; only its SHA-256 hash is stored in SQLite. Sessions expire after 30 days by default. Once at least 24 hours have passed since the previous refresh, authenticated use extends the server-side expiry to 30 days from the current request and reissues the same session cookie with a fresh `Max-Age`, extending the browser expiry too. Logout deletes the current session; recovery and admin password reset revoke all of that user's existing sessions.
- **Rate limiting** applies to registration, login, and recovery: 10 attempts per IP+username and 30 attempts per IP within a sliding five-minute window. Exceeding either limit returns 429 with a `Retry-After` header. The limiter is in memory and per backend process.
- **Proxy/client IPs** are taken from forwarded headers when `CPJUDGE_TRUST_PROXY=true` or the direct peer is loopback (`127.0.0.1` or `::1`), so local development through the Next proxy rate-limits per visitor with zero configuration. `CF-Connecting-IP` is preferred, followed by the **last** `X-Forwarded-For` entry; with a single trusted proxy, a client cannot spoof the limit key by prepending earlier entries. Other peers ignore forwarded headers unless `CPJUDGE_TRUST_PROXY=true`.

#### Environment variables

| Variable                | Default           | Purpose                                                                                                                                                           |
| ----------------------- | ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CPJUDGE_COOKIE_NAME`   | `cpjudge_session` | Session-cookie name.                                                                                                                                              |
| `CPJUDGE_SESSION_DAYS`  | `30`              | Session lifetime and cookie `Max-Age`, in days.                                                                                                                   |
| `CPJUDGE_COOKIE_SECURE` | `false`           | Adds the cookie's `Secure` attribute; set to `true` behind HTTPS, not on plain HTTP.                                                                              |
| `CPJUDGE_ADMINS`        | empty             | Comma-separated usernames allowed to use admin endpoints; matching is case-insensitive.                                                                           |
| `CPJUDGE_TRUST_PROXY`   | `false`           | Trust forwarded headers from every peer when `true`; loopback peers trust them even when `false`. `CF-Connecting-IP` wins, then the last `X-Forwarded-For` entry. |

Set an admin before starting the backend, for example in PowerShell:

```powershell
$env:CPJUDGE_ADMINS = "yourusername"
```

For production behind HTTPS, the recommended settings are `CPJUDGE_TRUST_PROXY=true` and `CPJUDGE_COOKIE_SECURE=true`; also configure an explicit `CPJUDGE_ALLOW_ORIGINS` when using direct browser-to-FastAPI connections.

These variables are read when the backend starts; restart uvicorn after changing them.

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

### Sandbox security model

All flags below are from `backend/app/sandbox.py::_docker` (current code):

| Flag                               | Effect / why it matters                                                                                                               |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `docker run -i`                    | Attaches stdin so the program can read it — without it, `cin`/`getline` hit EOF immediately and programs read garbage (the `-i` bug). |
| `--rm`                             | Removes the container after each run; nothing persists between requests.                                                              |
| `--network none`                   | No network devices at all — submitted code cannot make outbound connections (verified by `test_sandbox_isolation.py`).                |
| `--memory <N>m --memory-swap <N>m` | Hard cgroup memory cap (and no swap escape) per submitted process; oversized allocations get OOM-killed (verified).                   |
| `--cpus 1`                         | Bounds CPU so one submission can't hog a whole host.                                                                                  |
| `--pids-limit 128`                 | Caps process/fork count — stops fork-bomb style abuse.                                                                                |
| `--cap-drop ALL`                   | Strips all Linux capabilities from the container.                                                                                     |
| `--security-opt no-new-privileges` | Prevents gaining any privilege ever (no setuid tricks).                                                                               |
| `--read-only`                      | Root filesystem is read-only — submitted code can't modify the image.                                                                 |
| `--tmpfs /tmp:rw,size=32m,noexec`  | Isolated 32 MB scratch space that cannot execute code.                                                                                |
| `-v <workdir>:/work -w /work`      | Only the submission's temp dir is mounted/writable; code runs there.                                                                  |
| sandbox image `USER runner`        | Unprivileged, `nologin` user (not root) executes everything.                                                                          |

On top of the container: the API shells to the host daemon with exactly these flags, deletes the `Workspace` temp dir after every request, and every trace runs inside the same sandbox (the tracer is not trusted on the host). No compile, run, or trace ever happens on the host in Docker mode. The browser interpreter fallback has no sandbox at all — it runs in the user's own browser tab and is always labeled approximate.

### Execution lifecycle & compile cache

- Each judge/trace request lazily starts **one** sandbox container per request workspace with the isolation flags above; compilation, every test execution, and the tracer run via `docker exec` inside that container (compile is capped at 512 MiB, and `docker update` applies each test's memory limit before it runs).
- Tests of a single submission share that container's PID namespace/cgroup; detached child processes are reaped between tests.
- The container is always removed afterwards (`docker rm -f`, with `--rm` as backup), and cleanup waits for in-flight container startup so a cancelled request cannot leak a container.
- Compiles are cached in a bounded cache keyed by source bytes + compile flags + Docker image ID; the binary and successful compiler diagnostics are stored via atomic replace, and only successful compiles are cached (failures fall back to normal compilation).
- Cache location: the system temp dir under `cpjudge-compile-cache` (override with `CPJUDGE_COMPILE_CACHE_DIR`); size bound 128 MiB (override with `CPJUDGE_COMPILE_CACHE_MAX_BYTES`, `0` disables).
- Effect: re-running or visualizing unchanged code skips recompilation (warm Run ~0.99 s vs ~1.14 s cold; cached Visualize ~3.74 s vs ~4.18 s).
- The image ID is resolved once per backend process, so restart the backend after rebuilding `cpjudge-runner` for the cache to key on the new image.
- Semantics are unchanged: verdicts stay HTTP 200 with the verdict in the body, and time/memory limits, hidden-test masking, the trace `steps/truncated/stdout` shape, 256 KiB output clipping, and local/unsandboxed mode all behave as before.

## Competition

- **Levels:** easy, medium, hard. The easy quiz is open immediately; the medium quiz requires the easy quiz passed, and the hard quiz requires medium. Passing a quiz unlocks that level permanently.
- **Qualification quiz:** 20 multiple-choice questions in 5 minutes (300 s), 14 correct to pass, one attempt per level per day. Answers are graded server-side; an expired session counts as a failed attempt and can be retried after midnight UTC.
- **Daily questions:** each level has 10 questions. Starting a question consumes that level's day; you may submit repeatedly while it is active, and it ends when solved, when you reveal the solution, or at midnight UTC (`expired`). The reference solution and a short explanation are revealed when the attempt ends.
- **Scoring:** `base = 100/200/300` by level, `accuracy = tests passed / total`, `speed = 1 + 0.5 × max(0, 1 − elapsed/600 s)`, `retry = max(0.5, 1 − 0.2 × failed submissions)`. Full solve: `max(base × speed × retry, 0.75 × base)`. Partial: `base × accuracy × speed × retry × 0.5`. The attempt keeps the best submission score; compile errors award 0 and do not reduce the retry bonus.
- **Leaderboard:** sums attempt points per user, all-time or from Monday 00:00 UTC. Ties break on solved count, then earliest achievement. The current user's row and rank are returned even outside the top 50.
- **Auth and preview:** signed-out visitors can open `/competition` and the leaderboard; starting a quiz or question requires sign-in. `?next=/competition/...` returns the learner to the same page after login, registration, and the recovery-code step.
- **Grading:** competition code compiles and runs against hidden tests in the same Docker sandbox as the judge, sharing one concurrency semaphore. There is no browser-engine fallback; if the backend or sandbox is unavailable, the UI says so.
- **Content verification:** `backend/tests/test_competition_content.py` checks structure, and `backend/tests/test_competition_content_docker.py` compiles every starter and runs every reference solution against its tests (Docker-marked, auto-skips without the sandbox).

## Troubleshooting

| Symptom                                                                                                                     | Likely cause                                                                                                                                                                                            | Fix                                                                                                                                                                                            |
| --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Every request → **503** "Sandboxed execution is unavailable: Docker is required"                                            | Docker daemon down, `cpjudge-runner` image missing, `CPJUDGE_SANDBOX=local` set without `ALLOW_UNSANDBOXED_LOCAL_EXECUTION=true`, or an API container started without the Docker socket / `/tmp` mounts | Start Docker (Desktop); `docker image ls` to confirm `cpjudge-runner`; check env vars; for manual `docker run`, mount `/var/run/docker.sock` and `/tmp`                                        |
| Frontend can't reach backend / engine badge shows "Approximate — browser engine" / Backend dialog "Could not reach backend" | Backend not running or wrong port; wrong `BACKEND_URL` on the Next server; stale direct-override URL in `localStorage`; direct-mode CORS blocked                                                        | Confirm `http://localhost:8000/api/health`; check `BACKEND_URL`; clear the **Backend** dialog override to return to the proxy; for direct mode confirm `CPJUDGE_ALLOW_ORIGINS`                 |
| Sign-in appears to do nothing when the **Backend** dialog override is set                                                   | A direct cross-origin connection makes the session cookie third-party; SameSite=Lax and credentialed-CORS requirements can prevent it from being sent                                                   | Clear the override to use the same-origin proxy; for direct mode, set `CPJUDGE_ALLOW_ORIGINS` to the explicit frontend origin (for example `http://localhost:3000`) rather than relying on `*` |
| Login, registration, or recovery returns **429** "Too many attempts"                                                        | The five-minute sliding-window limit was reached: 10 attempts per IP+username or 30 per IP                                                                                                              | Wait for the number of seconds in the `Retry-After` response header, then retry                                                                                                                |
| Auth cookie is not stored in production                                                                                     | `CPJUDGE_COOKIE_SECURE` does not match the deployment scheme; browsers can drop a `Secure` cookie delivered over plain HTTP                                                                             | Set `CPJUDGE_COOKIE_SECURE=true` only behind HTTPS; leave it `false` for local plain HTTP                                                                                                      |
| A user forgets their password but has their recovery code                                                                   | Recovery is code-based; there is no email flow                                                                                                                                                          | Open `/forgot-password` and submit the username, recovery code, and a new password; success signs the user in immediately                                                                      |
| A user loses both their password and recovery code                                                                          | Self-service recovery requires the code                                                                                                                                                                 | An admin sets a new password with `POST /api/admin/users/{username}/reset-password` and `{password}`; this also revokes the user's existing sessions                                           |
| Trace returns an error / no steps while judge works                                                                         | `gdb` missing inside the sandbox image, or an old baked image                                                                                                                                           | Rebuild `cpjudge-runner` from `backend/runner` (`docker build --no-cache -t cpjudge-runner ./backend/runner`); confirm `gdb` exists inside the image                                           |
| Change to `backend/runner/trace_runner.py` has no effect                                                                    | The image bakes the tracer at build time (`COPY trace_runner.py /opt/trace_runner.py`)                                                                                                                  | Rebuild `cpjudge-runner` pointing at the current tree; verify with `docker run --rm cpjudge-runner sha256sum /opt/trace_runner.py` against the local file                                      |
| Judge works but trace hangs / 509s                                                                                          | `CPJUDGE_MAX_STEPS` too large, or tracing an infinite loop                                                                                                                                              | Lower `max_steps`; the tracer enforces an overall `CPJUDGE_TRACE_TIMEOUT` (default 120 s)                                                                                                      |
| Docker-marked tests skip unexpectedly                                                                                       | The suite did not detect the Docker daemon/image                                                                                                                                                        | Run `docker info` and `docker image inspect cpjudge-runner`; rebuild the image                                                                                                                 |
| Port 8000 busy                                                                                                              | Another uvicorn/container is using it                                                                                                                                                                   | Stop the other process/container (`docker ps`, `Stop-Process -Name uvicorn` on Windows, `pkill -f uvicorn` elsewhere), or use a different port and update `BACKEND_URL` / the direct override  |
| `cpjudge-api` not found / Compose build fails                                                                               | Wrong working directory                                                                                                                                                                                 | Run `docker compose up --build` from `backend/`, or `docker build -t cpjudge-api -f ./backend/Dockerfile.api ./backend` from repo root                                                         |
| Frontend on unexpected port                                                                                                 | Next dev default is `http://localhost:3000` (not 5173)                                                                                                                                                  | Open `http://localhost:3000`                                                                                                                                                                   |

## Further reading

- [`backend/README.md`](backend/README.md) — backend-focused notes and API examples (some verification details are older; trust the code/config and this README where they disagree).
