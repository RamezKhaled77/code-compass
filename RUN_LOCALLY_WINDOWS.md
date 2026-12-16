# RUN LOCALLY (Windows) — Quick Reference

## Prerequisites
| Tool | Install |
|------|---------|
| Docker Desktop | `winget install Docker.DockerDesktop` |
| Node.js 20+ | `winget install OpenJS.NodeJS` |
| pnpm | `corepack enable` |
| Python 3.12+ (local backend / tests) | https://www.python.org/downloads/ |

> Start Docker Desktop (Linux containers) and wait for "Docker Desktop is running"

---

## Quick Start

### 1. Backend (pick A or B)

**Option A — local Python venv (simplest):**
```powershell
cd D:\code-compass-main\backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
> Docker Desktop must still be running so the backend can start `cpjudge-runner` containers.

**Option B — Docker Compose:**
```powershell
cd D:\code-compass-main\backend
docker compose up --build
```
> The API container shells out to the host Docker daemon via the mounted `/var/run/docker.sock` and shares `/tmp` with the host. The stock image runs `uvicorn` without `--reload`; restart/rebuild after backend code changes.

- Health check: `http://localhost:8000/api/health` → `{"ok":true}`
- Keep this terminal open.

### 2. Frontend (new terminal)
```powershell
cd D:\code-compass-main
corepack enable   # once, if pnpm is not installed
pnpm install      # delete node_modules first if installed with bun/npm
pnpm dev
```
- Opens at `http://localhost:3000` (Next.js dev server).
- Production: `pnpm build; pnpm start`.
- No Backend dialog setup is needed with the backend on port 8000: by default `next.config.ts` proxies same-origin `/api/:path*` to `${process.env.BACKEND_URL ?? "http://localhost:8000"}/api/:path*` on the Next server. For a different backend URL, set the server-side `BACKEND_URL` before starting Next: `$env:BACKEND_URL = "http://localhost:8000"; pnpm dev`.
- Optional direct mode: **Backend** dialog → paste `http://localhost:8000` → **Save & test**. This stores `cpjudge.backend-url` in `localStorage` and sends browser requests straight to FastAPI (CORS via `CPJUDGE_ALLOW_ORIGINS`, default `*`); clear it to return to the proxy.

---

## Build Sandbox Image (required for judging/tracing)
```powershell
# From repo root
docker build -t cpjudge-runner ./backend/runner
```
> Required or every compile/run/trace returns 503. `backend/runner/trace_runner.py` is COPY'd into the image at build time — rebuild after changing `backend/runner/` files.

---

## Run Backend Tests (optional)
```powershell
cd D:\code-compass-main\backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
python -m pytest -m "not docker"   # fast subset (~33 tests, ~1s; no Docker needed)
python -m pytest                   # full suite (needs Docker Desktop + cpjudge-runner; ~2.5 min)
```
> `cpjudge-api` installs only `requirements.txt` and copies only `app/` (no tests), so run pytest from the local venv.

---

## Troubleshooting
| Problem | Fix |
|---------|-----|
| `cpjudge-api` not found / compose build fails | Run from `backend/` for compose, or from repo root for `docker build -t cpjudge-api -f ./backend/Dockerfile.api ./backend` |
| Every request returns 503 ("Docker required") | Start Docker Desktop; build `cpjudge-runner` (above); if using a manual `docker run`, mount `/var/run/docker.sock` and `/tmp` (see Notes) |
| Trace returns an error / no steps | Rebuild `cpjudge-runner` (`docker build --no-cache -t cpjudge-runner ./backend/runner`); confirm `gdb` exists inside the image |
| Port 8000 busy | Stop the other uvicorn/container (`docker ps`, `Stop-Process -Name uvicorn`) |
| Frontend says backend unreachable / uses browser engine | Confirm `http://localhost:8000/api/health`; check `BACKEND_URL` on the Next server or clear a stale direct override in the **Backend** dialog |
| Frontend on wrong port | Next dev default is `http://localhost:3000` (not 5173) |

---

## PowerShell Notes
- Use `;` for command chaining (not `&&`).
- `${PWD}` works in volume mounts; set env vars with `$env:NAME = "value"`.
- Manual container alternative (no compose), from repo root: `docker run --rm -p 8000:8000 -v //var/run/docker.sock:/var/run/docker.sock -v /tmp:/tmp -e CPJUDGE_IMAGE=cpjudge-runner cpjudge-api`. App code lives at `/srv` (`WORKDIR /srv`), not `/app`; mount at `/srv` and add `--reload` only if you want live reload.
