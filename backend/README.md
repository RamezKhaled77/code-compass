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

| Method | Path | Body | Returns |
| --- | --- | --- | --- |
| GET | `/api/problems` | — | built-in problem list |
| GET | `/api/problems/{id}` | — | problem + public test cases |
| POST | `/api/submissions` | `{ code, problem_id }` | `{ verdict, compiler_output, results[] }` |
| POST | `/api/trace` | `{ code, input, max_steps }` | `{ steps[], truncated, stdout }` |

## Connecting the frontend

Open the web app, click **Backend**, and paste your API base URL (e.g.
`http://localhost:8000`). It is stored in the browser only. Set
`CPJUDGE_ALLOW_ORIGINS` to your frontend origin in production.
