"""CP Judge & Visual Tracer — FastAPI backend.

Compiles and executes real C++ with g++ inside Docker, and produces execution
traces by driving gdb in MI mode. Jobs go through a small asyncio queue so
concurrent submissions do not thrash the host.
"""
from __future__ import annotations

import asyncio
import logging
import os

from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from . import auth, auth_routes, community, competition, competition_routes, problems as store, sandbox
from .concurrency import SEMAPHORE
from .sandbox import (SandboxError, Workspace, compile_cpp, run_binary, trace_binary,
                      compile_diagnostic_cpp, run_diagnostic_binary)
from .insights import analyze_trace, diagnostic_finding

logger = logging.getLogger("cpjudge")

MAX_CODE_BYTES = 100_000
MAX_TRACE_STEPS = int(os.environ.get("CPJUDGE_MAX_STEPS", "2000"))
# Cap the size of custom problems' inline test cases so a single submission
# cannot flood the sandbox with an unbounded list of tests or gigantic payloads.
MAX_CUSTOM_TESTS = int(os.environ.get("CPJUDGE_MAX_CUSTOM_TESTS", "10"))
MAX_CUSTOM_TEST_FIELD_CHARS = int(os.environ.get("CPJUDGE_MAX_CUSTOM_TEST_CHARS", "1000"))
# Per-test execution bounds for custom problems. Without these, a client could
# send time_limit_ms: 999999 (a request that runs for hours) or a non-numeric
# value that crashed the judge with an unhandled TypeError.
MIN_TEST_TIME_MS, MAX_TEST_TIME_MS = 100, 15_000
MIN_TEST_MEMORY_MB, MAX_TEST_MEMORY_MB = 32, 2048
# Transport-level request-body cap. Neither uvicorn nor FastAPI imposes one,
# so a multi-hundred-MB body would otherwise be fully buffered before Pydantic
# rejects it (and its 422 echoes the whole payload back to the client).
MAX_REQUEST_BODY_BYTES = int(os.environ.get("CPJUDGE_MAX_BODY_BYTES", 1 * 1024 * 1024))

app = FastAPI(title="CP Judge & Visual Tracer")


class BodyLimitMiddleware:
    """Reject request bodies larger than MAX_REQUEST_BODY_BYTES with a 413.

    Declared sizes (Content-Length) are rejected before the body is read;
    chunked bodies are counted as they stream and cut off before the app's
    response reaches the client.
    """

    def __init__(self, app, max_bytes: int):
        self.app = app
        self.max_bytes = max_bytes

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        declared = 0
        for key, value in scope.get("headers", []):
            if key == b"content-length":
                declared = int(value)
                break
        if declared > self.max_bytes:
            response = JSONResponse(
                {"detail": f"Request body too large: {declared} bytes exceeds the "
                           f"{self.max_bytes}-byte limit."},
                status_code=413,
            )
            await response(scope, receive, send)
            return

        received = 0
        replied = False

        async def counting_receive():
            nonlocal received
            msg = await receive()
            if msg["type"] == "http.request":
                received += len(msg.get("body", b""))
            return msg

        async def guarded_send(message):
            nonlocal replied
            if received > self.max_bytes:
                if replied or message["type"] != "http.response.start":
                    return
                replied = True
                response = JSONResponse(
                    {"detail": f"Request body exceeds the {self.max_bytes}-byte limit."},
                    status_code=413,
                )
                await response(scope, receive, send)
                return
            await send(message)

        await self.app(scope, counting_receive, guarded_send)


app.add_middleware(BodyLimitMiddleware, max_bytes=MAX_REQUEST_BODY_BYTES)


def _cors_allowed_origins() -> list[str]:
    configured = os.environ.get(
        "CPJUDGE_ALLOW_ORIGINS",
        "http://localhost:3000,http://127.0.0.1:3000",
    )
    origins = [origin.strip() for origin in configured.split(",") if origin.strip()]
    if "*" in origins:
        raise RuntimeError(
            "CPJUDGE_ALLOW_ORIGINS must list explicit origins when credentialed CORS is enabled."
        )
    return origins


app.add_middleware(
    CORSMiddleware,
    # Credentialed browser requests cannot use a wildcard origin. Keep local
    # development convenient while requiring deployments to configure their
    # own explicit frontend origins.
    allow_origins=_cors_allowed_origins(),
    allow_methods=["*"],
    allow_headers=["*"],
    allow_credentials=True,
)
app.include_router(auth_routes.router)
app.include_router(competition_routes.router)
app.include_router(community.router)


@app.middleware("http")
async def no_store_auth_responses(request: Request, call_next):
    response = await call_next(request)
    refresh_token = getattr(request.state, "session_refresh_token", None)
    if refresh_token is not None:
        auth_routes._set_session_cookie(response, refresh_token)
    if request.url.path.startswith(("/api/auth/", "/api/admin/")):
        response.headers["Cache-Control"] = "no-store"
    return response


_semaphore = SEMAPHORE


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    """Last-resort handler: never leak a raw traceback to the client.

    Full detail (traceback) stays in the server log; the client gets the same
    {"detail": "..."} shape every other application-level error uses.
    """
    logger.exception("Unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse(
        {"detail": "Internal server error."},
        status_code=500,
    )


@app.on_event("startup")
def _startup() -> None:
    store.init_db()
    competition.init_db()
    community.init_db()
    auth.purge_expired_sessions()
    # Loud, unmistakable banner whenever local (non-Docker) execution is armed.
    from .sandbox import LOCAL_EXEC_ALLOW, MODE
    if MODE == "local":
        if LOCAL_EXEC_ALLOW:
            bar = "!" * 78
            for line in (
                "!!  UNSANDBOXED LOCAL EXECUTION IS ENABLED",
                "!!  CPJUDGE_SANDBOX=local + ALLOW_UNSANDBOXED_LOCAL_EXECUTION=true",
                "!!  Untrusted C++ will be compiled and run DIRECTLY ON THIS HOST",
                "!!  (rlimits only, no container). Use ONLY on a disposable machine.",
            ):
                logger.warning("%s\n%s\n%s", bar, line, bar)
        else:
            logger.warning(
                "CPJUDGE_SANDBOX=local is set but ALLOW_UNSANDBOXED_LOCAL_EXECUTION=true "
                "is not; all sandboxed operations will be refused with 503 "
                "(Docker is required for sandboxed execution)."
            )


class SubmissionIn(BaseModel):
    code: str = Field(max_length=MAX_CODE_BYTES)
    problem_id: str
    starter: str | None = None
    tests: list[dict] | None = None


class TraceIn(BaseModel):
    code: str = Field(max_length=MAX_CODE_BYTES)
    input: str = ""
    max_steps: int = MAX_TRACE_STEPS


class DiagnoseIn(BaseModel):
    code: str = Field(max_length=MAX_CODE_BYTES)
    input: str = ""


def normalize(text: str) -> str:
    """Trim trailing whitespace per line, drop trailing blank lines."""
    lines = [ln.rstrip() for ln in text.replace("\r\n", "\n").split("\n")]
    while lines and lines[-1] == "":
        lines.pop()
    return "\n".join(lines)


def _validate_custom_tests(tests: list[dict]) -> None:
    """Reject custom-problem inline tests that exceed the configured caps.

    Runs before any compilation/execution so oversized payloads are refused
    cleanly with a 400 rather than flooding the sandbox or hanging.
    Also normalizes absent input/expected to "" and range-checks the optional
    per-test time/memory fields (a non-numeric time_limit_ms used to reach the
    judge and crash with an unhandled TypeError -> raw 500).
    """
    if not isinstance(tests, list):
        raise HTTPException(400, "tests must be a list of test-case objects.")
    if len(tests) > MAX_CUSTOM_TESTS:
        raise HTTPException(
            400,
            f"Too many test cases: {len(tests)} exceeds the maximum of "
            f"{MAX_CUSTOM_TESTS} allowed per custom problem.",
        )
    for idx, test in enumerate(tests):
        if not isinstance(test, dict):
            raise HTTPException(400, f"test at index {idx} must be an object.")
        for field in ("input", "expected"):
            value = test.get(field)
            # Absent/None means empty (valid) — but actually *store* that, or
            # the judge later calls normalize(None) and 500s.
            if value is None:
                test[field] = ""
                continue
            if not isinstance(value, str):
                raise HTTPException(
                    400, f"test at index {idx} field '{field}' must be a string."
                )
            if len(value) > MAX_CUSTOM_TEST_FIELD_CHARS:
                raise HTTPException(
                    400,
                    f"test at index {idx} field '{field}' is {len(value)} "
                    f"characters, exceeding the maximum of "
                    f"{MAX_CUSTOM_TEST_FIELD_CHARS}.",
                )
        for field, lo, hi in (
            ("time_limit_ms", MIN_TEST_TIME_MS, MAX_TEST_TIME_MS),
            ("memory_mb", MIN_TEST_MEMORY_MB, MAX_TEST_MEMORY_MB),
        ):
            value = test.get(field)
            if value is None:
                continue
            if isinstance(value, bool) or not isinstance(value, (int, float)) \
                    or not (lo <= value <= hi):
                raise HTTPException(
                    400,
                    f"test at index {idx} field '{field}' must be a number "
                    f"between {lo} and {hi}.",
                )


@app.get("/api/health")
def health():
    return {"ok": True}


@app.get("/api/problems")
def api_problems():
    return [
        {k: v for k, v in p.items()}
        for p in store.list_problems()
    ]


@app.get("/api/problems/{problem_id}")
def api_problem(problem_id: str):
    problem = store.get_problem(problem_id, include_hidden=False)
    if not problem:
        raise HTTPException(404, "Unknown problem")
    return problem


async def _judge(payload: SubmissionIn, user_id: int | None = None) -> dict:
    custom = payload.problem_id.startswith("custom-")
    if custom and payload.starter is not None and payload.tests is not None:
        # Enforce the inline test-case caps *before* compiling or running
        # anything, so oversized custom problems are refused with a clean 400.
        _validate_custom_tests(payload.tests)
        problem = {"id": payload.problem_id, "starter": payload.starter, "tests": payload.tests}
    else:
        problem = store.get_problem(payload.problem_id, include_hidden=True)
        if not problem:
            raise HTTPException(404, "Unknown problem")

    with Workspace(payload.code) as ws:
        ok, compiler_output = await asyncio.to_thread(compile_cpp, ws)
        if not ok:
            return {"verdict": "CE", "compiler_output": compiler_output, "results": []}

        results, verdict = [], "AC"
        tests = problem.get("tests", []) if not custom else payload.tests
        tlimit = problem.get("time_limit_ms", 2000) if not custom else (payload.tests[0].get("time_limit_ms") or 2000) if custom and payload.tests else 2000
        memlimit = problem.get("memory_mb", 256) if not custom else (payload.tests[0].get("memory_mb") or 256) if custom and payload.tests else 256
        for idx, test in enumerate(tests):
            run = await asyncio.to_thread(
                run_binary, ws, test["input"],
                tlimit / 1000.0, memlimit,
            )
            if run.timed_out:
                status = "TLE"
            elif run.exit_code != 0:
                status = "RE"
            elif not run.output_truncated and normalize(run.stdout) == normalize(test["expected"]):
                status = "AC"
            else:
                status = "WA"
            if status != "AC" and verdict == "AC":
                verdict = status
            results.append({
                "index": idx,
                "status": status,
                "hidden": bool(test.get("hidden", False)),
                "input": None if test.get("hidden", False) else test.get("input"),
                "expected": None if test.get("hidden", False) else test.get("expected"),
                "actual": None if test.get("hidden", False) else run.stdout,
                "stderr": run.stderr[-2000:],
                "exit_code": run.exit_code,
                "output_truncated": run.output_truncated,
            })

        store.save_submission(payload.problem_id, payload.code, verdict, results, user_id=user_id)
        return {"verdict": verdict, "compiler_output": compiler_output, "results": results}


@app.post("/api/submissions")
async def api_submissions(payload: SubmissionIn, user: dict | None = Depends(auth.optional_user)):
    async with _semaphore:
        try:
            return await _judge(payload, user_id=user["id"] if user else None)
        except SandboxError as exc:
            raise HTTPException(503, str(exc)) from exc


@app.post("/api/trace")
async def api_trace(payload: TraceIn):
    async with _semaphore:
        with Workspace(payload.code) as ws:
            try:
                ok, compiler_output = await asyncio.to_thread(compile_cpp, ws)
            except SandboxError as exc:
                raise HTTPException(503, str(exc)) from exc
            if not ok:
                return {"verdict": "CE", "compiler_output": compiler_output,
                        "steps": [], "truncated": False, "stdout": "",
                        "insights": []}

            steps = max(1, min(payload.max_steps, MAX_TRACE_STEPS))
            try:
                trace = await asyncio.to_thread(trace_binary, ws, payload.input, steps)
            except SandboxError as exc:
                raise HTTPException(503, str(exc)) from exc
            trace.setdefault("steps", [])
            trace.setdefault("truncated", False)
            trace.setdefault("stdout", "")
            trace["insights"] = analyze_trace(trace["steps"], payload.code)
            trace["compiler_output"] = compiler_output
            trace["source"] = payload.code
            return trace


@app.post("/api/diagnose")
async def api_diagnose(payload: DiagnoseIn):
    """Run one caller-supplied visible/custom input with diagnostic flags."""
    if sandbox.MODE == "local":
        raise HTTPException(503, "Debug diagnosis requires the Docker sandbox.")
    async with _semaphore:
        with Workspace(payload.code) as ws:
            try:
                compiled, compiler_output = await asyncio.to_thread(compile_diagnostic_cpp, ws)
                if not compiled:
                    return {"compiled": False, "compiler_output": compiler_output,
                            "ran": False, "timed_out": False, "exit_code": None,
                            "finding": None}
                # Normal judge limit is 2 seconds; sanitizer overhead is allowed
                # up to 3x, bounded at 10 seconds.
                timeout = min(10, max(1, 3 * 2))
                run = await asyncio.to_thread(run_diagnostic_binary, ws,
                                              payload.input, timeout, 256)
            except SandboxError as exc:
                raise HTTPException(503, str(exc)) from exc
            return {"compiled": True, "compiler_output": compiler_output,
                    "ran": True, "timed_out": run.timed_out,
                    "exit_code": run.exit_code,
                    "finding": diagnostic_finding(run.stderr, run.exit_code, run.timed_out)}
