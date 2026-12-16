# Code Compass — Project Overview

**CP Judge & Visual Tracer for C++**. A web app that takes a C++ problem and
judges or runs real code in two modes:

- **Judge mode** — compiles the submitted C++ with `g++`, runs it against a set
  of test cases, and returns a verdict per test: `AC` / `WA` / `TLE` / `RE` / `CE`.
- **Trace mode** — compiles the same C++ and steps it line by line under GDB in
  Machine-Interface mode, returning a JSON trace of every step: current line,
  locals, call stack (recursion included), and data structures. The frontend
  renders this as an interactive player.

This is a **real** execution engine (g++ + GDB inside Docker), not a toy
interpreter. There is also a browser-interpreter fallback for zero-setup use,
but it is always labeled as approximate — never mistaken for the real path.

> Reference: `backend/README.md`, `backend/app/*.py`, `backend/runner/*`,
> `src/features/*`, `src/services/api.ts`, `src/shared/*`. The root `README.md` is
> the original product brief (Lovable era) and is partially stale — see §5.

---

## 1. Architecture in plain terms

There are **two execution engines**, chosen per request:

| Engine | What actually runs | Truthfulness |
| --- | --- | --- |
| **Docker backend** (default, production) | Real `g++` (compile), real binary run, real `gdb` (trace) — all inside a throwaway, network-less, resource-limited container | Exact |
| **Browser fallback** (`src/shared/lib/cpp-interpreter.ts`) | A custom tree-walking interpreter in JavaScript for a C++ subset | Approximate |

**How the engine is selected.** By default the browser calls the **same-origin
`/api` proxy**: `next.config.ts` rewrites `/api/:path*` to
`${process.env.BACKEND_URL ?? "http://localhost:8000"}/api/:path*` on the Next
server (`BACKEND_URL` is a server-side env var). The **Backend** dialog can
instead store a direct backend base URL in `localStorage`
(`cpjudge.backend-url`) so the browser talks to FastAPI directly (CORS is then
governed by `CPJUDGE_ALLOW_ORIGINS`, default `*`); clearing it returns to the
same-origin proxy. `src/features/judge/api.ts` exposes `api` (built on
`src/services/api.ts`) and `engine.submit` / `engine.trace`, which use the
backend when it is healthy (proxy or override) and fall back to the browser
interpreter otherwise. `EngineBadge`
(`src/features/judge/components/EngineBadge.tsx`) displays which engine produced
a given result ("Verified via real backend" vs "Approximate — browser engine").
A result's `engine` (`"backend"` / `"browser"`) is stored with the trace so the
badge survives a reload.

**Custom problems.** Authored on the `/problems` page and stored in the
browser's `localStorage` (`src/shared/lib/custom-problems.ts`), with ids prefixed
`custom-`. When the backend path is available (same-origin proxy or direct
override), custom problems are judged/traced through the **same** backend path
by passing starter + test cases inline in the submission body
(`api.submit(code, id, starter, tests)`); otherwise they run on the browser
engine.

The backend is a FastAPI app that shells out to the host Docker daemon,
maintaining an in-process asyncio concurrency semaphore (default 2) so
concurrent submissions don't thrash the host.

---

## 2. Sandboxing model

### Docker (default) — `backend/app/sandbox.py::_docker`
Every compile/run/trace is a `docker run` against the `cpjudge-runner` image
with these flags (from current code):

```
docker run -i --rm \
  --network none \
  --memory <N>m --memory-swap <N>m \
  --cpus 1 \
  --pids-limit 128 \
  --cap-drop ALL \
  --security-opt no-new-privileges \
  --read-only \
  --tmpfs /tmp:rw,size=32m,noexec \
  -v <workdir>:/work -w /work \
  cpjudge-runner <command>
```

- **Network isolation**: `--network none` — the container has no network at all.
- **Memory / CPU limits**: `--memory`/`--memory-swap` (a hard cgroup cap) and
  `--cpus 1` per submitted process.
- **Non-root, read-only**: the image runs as an unprivileged `runner` user
  (`Dockerfile` `USER runner`), the root FS is `--read-only`, and `/tmp` is an
  isolated 32 MB `noexec` tmpfs.
- **Privilege reduction**: `--cap-drop ALL` + `--security-opt
  no-new-privileges` stop the container from re-gaining capabilities.
- **`-i`**: attaches stdin so submitted programs that read stdin actually get
  it (see `ISSUES_AND_FIXES.md` — the `-i` bug).
- **`--pids-limit 128`**: bounds process/fork explosions.

The work directory (the submission's `main.cpp`, then its compiled `prog` and
`input.txt`) is bind-mounted at `/work` and deleted when the request finishes
(`Workspace` context manager). The container image (built from
`backend/runner/Dockerfile`) is `debian:bookworm-slim` with `g++`, `gdb`,
`python3`, and `pygdbmi==0.11.0.0`; the tracer `trace_runner.py` is copied in
at **build time**.

### Local / unsandboxed dev mode — `backend/app/sandbox.py`
Intended only for environments with no Docker daemon (CI sandboxes, some dev
machines). Set **both**:

```
CPJUDGE_SANDBOX=local
ALLOW_UNSANDBOXED_LOCAL_EXECUTION=true
```

It runs `g++` / `gdb` directly on the host under `resource` rlimits
(`RLIMIT_AS`, `RLIMIT_NPROC` floored at 1024, `RLIMIT_FSIZE` 64 MB) — **no
container, no network isolation**. It is a **double gate**: setting only
`CPJUDGE_SANDBOX=local` without the opt-in refuses every sandboxed operation
(compile, run, trace) with `503` "Sandboxed execution is unavailable: Docker
is required". When it *is* armed, the backend logs a loud `!!!!` warning banner
at startup. Never run it on a machine with untrusted data.

### What's verified live vs theoretical
- **Automated + live-verified under Docker**: network egress is actually
  blocked and a 700 MB allocation is actually OOM-killed by the 256 MB cap —
  `backend/tests/test_sandbox_isolation.py` (marked `slow`); hidden-test
  masking, WA diffs, CE diagnostics, TLE, and RE are verified against **real
  compiled binaries** in `backend/tests/test_judge_docker.py`.
- **Local gate**: `test_local_mode_refuses_without_explicit_opt_in` asserts the
  503 without the opt-in (promoted from strict-xfail when the gate landed in
  `91ba847`).
- **The browser interpreter has no sandbox at all** — it runs in the user's own
  browser tab; the UI labels it "Approximate — browser engine". It is not a
---

## 3. Tracer correctness (verified in code, `backend/runner/trace_runner.py`)

The tracer drives gdb in MI mode via `pygdbmi`, stepping the binary and at each
step recording `step`, `line`, `function`, `locals`, `stack`, `arrays`, and
`array_accesses`.

- **Declaration-order visibility** — the runner scans the *source* for
  declarations (`_declared_names` + `_continuation_names`, a heuristic, not a
  full parser) and keeps each name hidden until the current line reaches its
  declaration line (`active_decl`). A variable declared partway through `main`
  never appears in earlier steps.
- **Variable shadowing** — names are tracked as *sets of declaration lines*, so
  reusing a name in a later block doesn't surface stale values from an earlier
  one. Guarded by `test_shadowed_loop_variable_does_not_inherit_state`.
- **Non-indexable containers** — a container's parsed entries carry
  `indexable: bool` and, for maps, a parallel `keys` array (gdb prints
  `[key] = value`; the runner splits it back out). The frontend renders maps as
  key→value and suppresses numeric index labels for sets/stacks/queues
  (`src/features/judge/components/trace-player/DataStructuresPanel.tsx`).
- **Index-access highlighting** — for each step the runner emits
  `array_accesses: [{array, index, expr}]` by matching in-scope indexable
  containers on the current source line and safely evaluating the subscript
  expression (`eval_int`, skips anything with `++`/`--`). The trace player
  highlights the exact slot. Guarded by `test_array_index_access_is_highlighted`.
- Source-level caveat: gdb occasionally reports uninitialized memory at a
  just-entered loop header; tests sample body lines to stay deterministic.

---

## 4. Error-handling policy (real status-code conventions)

A **failing verdict** (WA/CE/TLE/RE) is a *valid request whose result is a
failure*: it is always **HTTP 200** with the verdict in the body (`results`
array), never a 4xx/5xx. Only a bad request or a broken environment is a
non-200. All application errors share one body shape: `{"detail": "..."}`.

| Status | Case | Where enforced |
| --- | --- | --- |
| `200` | Any verdict (AC/WA/CE/TLE/RE) and any trace result | judge/trace handlers |
| `413` | Body over `CPJUDGE_MAX_BODY_BYTES` (default 1 MB), cut off *before* buffering, no payload reflection | `BodyLimitMiddleware` |
| `422` | Pydantic validation (missing field, malformed JSON, `code` > 100 000 chars) | FastAPI default |
| `400` | Application validation (bad/inflated custom tests: limits, field types, time/memory ranges) | `_validate_custom_tests` |
| `404` | Unknown `problem_id` | get_problem / get_detail |
| `503` | Sandbox genuinely unavailable (Docker binary/daemon missing, local mode without opt-in) | `SandboxError` handlers |
| `500` | Anything unhandled — `{"detail":"Internal server error."}`, no traceback leaked; full trace logged | global `exception_handler` |

Custom-problem inline tests are bounded *before* compile/run: at most
`CPJUDGE_MAX_CUSTOM_TESTS` (10) tests, each `input`/`expected` under
`CPJUDGE_MAX_CUSTOM_TEST_CHARS` (1000) chars, `time_limit_ms` in 100–15 000,
`memory_mb` in 32–2048. The frontend mirrors these caps on the author page so
users never discover them via a rejected run.
---

## 5. Current state — works vs known gaps

**Works (verified):**
- Judge + trace end-to-end against real g++/GDB in Docker.
- Both engines selectable; browser fallback runs with zero setup.
- Hidden-test masking, WA side-by-side diff, CE diagnostics, TLE/RE detection.
- Tracer correctness (declaration-order, shadowing, map rendering, index
  highlighting).
- Structured error handling on both the backend and, since `5478866`, in the
  frontend (`ApiError` maps 503/400/413/etc to readable copy).
- Custom-problem authoring with import/export and limits shown upfront.
- Theme toggle for the Monaco editor (persisted), trace identity across reloads.

**Known gaps / notes (verified in current code):**
- **`/api/health` returns only `{"ok": true}`** (`backend/app/main.py`). It does
  **not** report which sandbox mode (Docker vs local/unsandboxed) the backend
  runs in, so the frontend **cannot** distinguish "real Docker" from "local
  unsandboxed" results. `EngineBadge` therefore says only "Verified via real
  backend", and its tooltip states sandboxing is enforced backend-side.
- The root `README.md` is the **original Lovable-era product brief** and is
  partially stale — it still hedges "Node.js (Express) or Python (FastAPI) —
  pick FastAPI" and says "3-5 built-in problems". The real code settles these:
  it's FastAPI, with **13 built-in problems**. Trust `backend/README.md` and
  the code over the root README where they disagree.
- Local (unsandboxed) mode, while implemented and tested, is only appropriate
  on a disposable machine.

**Uncommitted changes at the time of writing (snapshot, not current truth):**
the working tree was clean of tracked changes on `main` at `5478866`, with an
untracked `backend/tests/__pycache__/` directory (pytest bytecode-cache artifact
from running the test suite). That hash describes only the moment this note was
written; the current tree also contains the uncommitted Next.js frontend
migration and related changes — check `git status` for current state.

---

## 6. Test coverage (`backend/tests/`, 62 collected)

| Subset | Command | Count | Needs Docker? |
| --- | --- | --- | --- |
| Fast (HTTP policy + judge logic, sandbox stubbed) | `pytest -m "not docker"` | **33** | No (~1 s) |
| Real Docker judge + tracer | (removed by `not docker`) | **29** (incl. slow) | Yes |
| Slow security probes (`--network none` egress, OOM kill) | `-m "not slow"` skips | **2** | Yes |
| **Full suite** | `pytest` | **62** | Yes (~2.5 min) |

Coverage by area:
- `test_http_policy.py` — health, problem listing/detail (hidden tests masked),
  404/422/413/400/500/503 contract, no-payload-reflection, local-mode gate,
  run-step-docker-disappearing 503.
- `test_judge_logic.py` — verdict mapping with the sandbox stubbed
  (every verdict is 200), CE path, first-failure-wins, `expected`-omission
  coercion.
- `test_judge_docker.py` — all 13 built-ins judge AC, stdin reaches the
  sandbox, hidden masking, WA diff, CE diagnostics, TLE, RE, custom-test caps.
- `test_tracer.py` — fib stack growth/shrink, declaration-order hiding,
  shadowing, map rendering, vector index highlighting.
- `test_sandbox_isolation.py` — network egress blocked, memory cap OOM-kill.

**Not automated** (verified manually/live when needed): the exact startup
banner text when local mode is armed, and the browser interpreter's fidelity to
g++ for unusual C++ (a documented approximation).
  security boundary, and the UI does not present it as one.