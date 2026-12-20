# CP Judge & Visual Tracer — execution backend

Real C++ execution: `g++` compilation, sandboxed runs and `gdb --interpreter=mi`
tracing via pygdbmi. This cannot run on the Lovable edge runtime (no Docker, no
process spawning), so run it locally or on a VPS and point the frontend at it.

## Verification status (what has actually been proven)

Verified end to end against the real g++/GDB path (September 2026), using
`CPJUDGE_SANDBOX=local` because Docker is unavailable in the dev sandbox:

- Judge: all 5 seeded problems return **AC** from real compiled binaries;
  a wrong answer returns **WA** with a real diff; a syntax error returns **CE**
  with genuine g++ diagnostics; an infinite loop returns **TLE** via the real
  timeout.
- Tracer: recursive Fibonacci produces a genuine growing/shrinking GDB call
  stack (main → fib → fib → …, depth 8 observed) with real locals and correct
  program stdout; verified both via `POST /api/trace` and in the browser UI,
  which shows the "Verified via real backend" badge.

NOT yet verified: the Docker isolation path itself (`docker compose up`) — no
Docker daemon exists in this environment. The `local` sandbox mode uses
rlimits only and is for development; use Docker in production.

## Requirements

- Docker (the daemon must be reachable by the API process)
- Python 3.11+

## Setup

```bash
cd backend
docker build -t cpjudge-runner ./runner        # sandbox image (g++, gdb, pygdbmi)
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

## Prove the sandbox works before anything else

```bash
# 1. trivial compile + run inside the sandbox
printf '#include <cstdio>\nint main(){puts("hello sandbox");}' > /tmp/main.cpp
docker run --rm --network none --memory 256m --cpus 1 -v /tmp:/work -w /work \
  cpjudge-runner sh -c 'g++ -g -O0 main.cpp -o prog && ./prog'

# 2. API round trip
curl localhost:8000/api/health
curl localhost:8000/api/problems
```

## Prove GDB tracing works before touching the UI

```bash
curl -s localhost:8000/api/trace -H 'content-type: application/json' -d '{
  "code":"#include <iostream>\nint main(){int a[5]={1,2,3,4,5};int s=0;for(int i=0;i<5;i++)s+=a[i];std::cout<<s;}",
  "input":""
}' | head -c 2000
```

You should get `{"steps":[{"step":0,"line":...,"function":"main","locals":[...],"stack":[...],"arrays":[...]}],...}`.
Then try `fib` to confirm the stack grows and shrinks across recursive frames.

## Sandbox guarantees

Every submission gets a fresh `docker run --rm` container with `--network none`,
`--memory 256m`, `--cpus 1`, `--pids-limit 128`, `--cap-drop ALL`,
`--security-opt no-new-privileges`, a read-only rootfs, a non-root user, a
wall-clock `timeout` on compile (10s) and run (problem limit), and output capped
at 256 KB. Containers are never reused. GDB tracing runs in the same jail.

## API

| Method | Path                 | Body                         | Returns                                   |
| ------ | -------------------- | ---------------------------- | ----------------------------------------- |
| GET    | `/api/problems`      | —                            | built-in problem list                     |
| GET    | `/api/problems/{id}` | —                            | problem + public test cases               |
| POST   | `/api/submissions`   | `{ code, problem_id }`       | `{ verdict, compiler_output, results[] }` |
| POST   | `/api/trace`         | `{ code, input, max_steps }` | `{ steps[], truncated, stdout, insights[] }` |
| POST   | `/api/diagnose`      | `{ code, input? }`           | `{ compiled, compiler_output, ran, timed_out, exit_code, finding }` |

## Error-handling policy (verified against the real server)

A failing _verdict_ (WA / CE / TLE / RE) is a valid request whose result is a
failing verdict: it is always HTTP **200** with the verdict in the body, never
an HTTP-level error. Only a bad _request_ or a broken _environment_ produces a
non-200 status:

| Status | Case                                                                                                                       | Body shape          |
| ------ | -------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| 200    | Valid request, any verdict (AC / WA / CE / TLE / RE), any trace result, or a completed diagnostic run                     | verdict-specific    |
| 413    | Request body over `CPJUDGE_MAX_BODY_BYTES` (default 1 MB) — rejected before buffering                                      | `{"detail": "..."}` |
| 422    | Pydantic-level validation failure (missing field, malformed JSON, `code` over 100 000 chars) — FastAPI's idiomatic default | `{"detail": [...]}` |
| 400    | Application-level validation (unknown/malformed custom test fields, over-limit custom tests)                               | `{"detail": "..."}` |
| 404    | Unknown `problem_id` (built-in problems, and `GET /api/problems/{id}`)                                                     | `{"detail": "..."}` |
| 503    | Sandbox genuinely unavailable (Docker binary/daemon missing)                                                               | `{"detail": "..."}` |
| 500    | Anything unhandled — structured, no traceback to the client; full detail logged server-side                                | `{"detail": "..."}` |

`/api/diagnose` accepts only caller supplied source and input (visible test
input or custom input); it does not accept test indices and never loads or
returns hidden tests. It uses a separate ASan/UBSan compile configuration,
the same sandbox gates and concurrency semaphore, and a six-second execution
cap (three times the standard two-second limit). Trace responses add an
`insights` array computed from the returned steps without rerunning the code.
Diagnosis returns HTTP 503 with `{"detail":"Debug diagnosis requires the Docker sandbox."}`
when `CPJUDGE_SANDBOX=local`; it does not relax the local-mode virtual-memory
limit, which can prevent AddressSanitizer from starting.

Custom-problem inline tests are additionally bounded before compile/run:
at most `CPJUDGE_MAX_CUSTOM_TESTS` (10) tests, each field under
`CPJUDGE_MAX_CUSTOM_TEST_CHARS` (1000) characters, `time_limit_ms` between
100 and 15000, and `memory_mb` between 32 and 2048.

## Connecting the frontend

Open the web app, click **Backend**, and paste your API base URL (e.g.
`http://localhost:8000`). It is stored in the browser only. Set
`CPJUDGE_ALLOW_ORIGINS` to your frontend origin in production.

## Tests

The backend ships a pytest suite under `backend/tests`. It boots the app
in-process against a throwaway SQLite DB (never your real `cpjudge.db`)
and covers the HTTP error policy, the judge verdict logic, the real
Docker judge path, tracer semantics (gdb in the container), and two slow
security properties. It is the automated version of the manual sweep that
caught the project's past bugs (stdin plumbing, `expected: null` crash,
body-reflection leak, per-test recompiles, tracer visibility bugs).

```bash
cd backend
python3 -m pip install -r requirements-dev.txt   # pytest + httpx

python3 -m pytest                  # full suite (~2.5 min; real Docker judging + tracing)
python3 -m pytest -m "not docker"  # fast subset (~1 s): HTTP policy + verdict logic with the sandbox stubbed — runs without Docker
python3 -m pytest -m "not slow"    # skip the slow security probes (network isolation, OOM kill)
```

- `docker`-marked tests drive the real sandbox (compile/run/gdb containers).
  They skip automatically — with a reason, not a failure — when the Docker
  daemon or the `cpjudge-runner` image is unavailable. Build the image with
  `docker build -t cpjudge-runner ./runner`.
- `slow`-marked tests prove the isolation properties that only exist under
  Docker (`--network none` actually blocking an outbound connection, and a
  700 MB allocation actually getting OOM-killed by the 256 MB cap). Exclude
  them in a quick dev loop, but a full check must run them.
- The local-mode double gate is implemented in `app/sandbox.py`
  (`_ensure_local_allowed`): `CPJUDGE_SANDBOX=local` only engages when
  `ALLOW_UNSANDBOXED_LOCAL_EXECUTION=true` is also set; without it every
  sandboxed operation (compile, run, trace) is refused with a `503`, and with
  it a loud warning banner is logged at startup. The corresponding test
  (`test_local_mode_refuses_without_explicit_opt_in`) was promoted from a
  strict xfail to a real green test when the gate landed.
