# RUN LOCALLY — Quick Reference

Task-oriented cheatsheet for `code-compass`. All paths are relative to the repo
root unless noted.

## Prerequisites (verified in the current tree)

| Tool | Version | Where it's pinned |
| --- | --- | --- |
| Python | 3.12+ (tested on 3.12.3) | `backend/Dockerfile.api` uses `python:3.12-slim` |
| Node.js | 20+ (tested on 26.8.1) | Next.js 16 (`package.json`) |
| Docker | 20+ (tested on 29.1.3) | `backend/requirements` + `sandbox.py` |
| g++ | 13.x host, **only needed for local/unsandboxed mode** | not used on the host in normal mode |
| Package manager | `pnpm` (`pnpm-lock.yaml` is the only lockfile; run `corepack enable` if pnpm is missing) | — |

Backend Python deps (`backend/requirements.txt`): `fastapi==0.115.6`,
`uvicorn[standard]==0.34.0`, `pydantic==2.10.4`.
Dev/test deps (`backend/requirements-dev.txt`): `pytest==9.1.1`, `httpx==0.28.1`.

---

## Start the backend — normal (Docker-sandboxed) mode

```bash
cd backend

# 1) Build the sandbox image once (see below)
docker build -t cpjudge-runner ./runner

# 2) Install backend deps (use a venv if you like)
pip install -r requirements.txt          # or: python3 -m venv .venv && .venv/bin/pip install -r requirements.txt

# 3) Run the API (SQLite DB created automatically at backend/cpjudge.db on first boot)
uvicorn app.main:app --reload --port 8000
```

- Health check: `curl http://localhost:8000/api/health` → `{"ok":true}`
- `cpjudge-runner` must be built (see "Build the sandbox image" below) or every
  request will 503.

---

## Start the backend — local / unsandboxed dev mode

**Disables the sandbox.** Runs g++/GDB directly on the host with rlimits only.
Only for environments with no Docker daemon (CI sandboxes, some dev machines).

```bash
cd backend
pip install -r requirements.txt

# BOTH vars are required. Without the opt-in, every request fails 503.
CPJUDGE_SANDBOX=local ALLOW_UNSANDBOXED_LOCAL_EXECUTION=true \
  uvicorn app.main:app --port 8000
```

⚠️ A loud `!!!!` banner is logged at startup. If you only set
`CPJUDGE_SANDBOX=local` (without the allow var), the app starts but refuses all
compile/run/trace with **503 "Sandboxed execution is unavailable: Docker is
required"**. Never use this mode on a machine with untrusted data.

---

## Start the frontend

```bash
# if pnpm is not installed
corepack enable

# one-time install (delete node_modules first if it was installed with bun/npm)
pnpm install

# Next.js dev server (default http://localhost:3000)
pnpm dev

# production build + production server
pnpm build && pnpm start
```

**Connect it to the backend:** by default the frontend uses a **same-origin
proxy** — `next.config.ts` rewrites `/api/:path*` to
`${process.env.BACKEND_URL ?? "http://localhost:8000"}/api/:path*`. `BACKEND_URL`
is a server-side env var for the Next server (leave it unset to use
`http://localhost:8000`).

To connect the browser **directly** to FastAPI instead, open the app, click
**Backend**, paste the API base URL (e.g. `http://localhost:8000`) and *Save &
test*. The override is stored in `localStorage` (`cpjudge.backend-url`) in this
browser only; leave it empty to return to the same-origin proxy. Direct mode is
subject to FastAPI CORS — set `CPJUDGE_ALLOW_ORIGINS` to your frontend origin
(default `*`).

---

## Run the backend test suite

```bash
cd backend
# one-time
pip install -r requirements-dev.txt     # adds pytest + httpx

python3 -m pytest                           # full suite (~2.5 min; real Docker judging + tracing)
python3 -m pytest -m "not docker"           # FAST subset (~1 s), sandbox stubbed — no Docker needed
python3 -m pytest -m "not slow"             # skip the slow security probes (network isolation, OOM kill)
```

- 62 tests collected: 33 `not docker`, 29 Docker-marked (of which 2 are `slow`).
- Docker-marked tests **skip automatically** (with a reason, not a failure) if
  the daemon or the `cpjudge-runner` image is missing.

---

## Build the sandbox Docker image

```bash
# from repo root
docker build -t cpjudge-runner ./backend/runner
```

**Force a rebuild if it's stale** — this has bitten the project before. The
image bakes the tracer at build time:

```
COPY trace_runner.py /opt/trace_runner.py
```

So if you change anything under `backend/` (especially `runner/trace_runner.py`,
or the `Dockerfile` itself), **rebuild** pointing at the *current* tree or you
will be running the old baked code:

```bash
docker build --no-cache -t cpjudge-runner ./runner   # from backend/
# verify the bake actually picked up your change:
docker run --rm cpjudge-runner sha256sum /opt/trace_runner.py   # compare the hash to your local file
```

---

## Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Every request → **503** "Sandboxed execution is unavailable: Docker is required" | Docker daemon down, or `cpjudge-runner` image missing, or `CPJUDGE_SANDBOX=local` set without `ALLOW_UNSANDBOXED_LOCAL_EXECUTION=true` | `sudo systemctl start docker` (or start Docker Desktop); `docker image ls` to confirm the image; check your env vars |
| Frontend **Backend** dialog: "Could not reach backend" | Backend not running, wrong port/URL, or CORS | Start uvicorn; re-check the base URL; confirm `CPJUDGE_ALLOW_ORIGINS` |
| Trace returns an error / empty steps that judge does not | `gdb` missing **inside the sandbox image** (or an old baked image) | Rebuild `cpjudge-runner` from `backend/runner` (see above); `docker exec -it <id> which gdb` to confirm |
| Change to `runner/trace_runner.py` has no effect | The image bakes the tracer at build time | `docker build --no-cache -t cpjudge-runner ./runner` |
| Judge "works" but trace hangs/509s | `CPJUDGE_MAX_STEPS` too large, or tracing an infinite loop | Lower `max_steps`; the tracer enforces an overall `CPJUDGE_TRACE_TIMEOUT` (default 120 s) |
| Tests that need Docker skip "without a reason I expected" | Docker not detected by the suite | Run `docker info` and `docker image inspect cpjudge-runner`; rebuild the image |
| Port 8000 busy | Another uvicorn running | `pkill -f uvicorn` or pick a new port and update the Backend URL