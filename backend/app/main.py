"""CP Judge & Visual Tracer — FastAPI backend.

Compiles and executes real C++ with g++ inside Docker, and produces execution
traces by driving gdb in MI mode. Jobs go through a small asyncio queue so
concurrent submissions do not thrash the host.
"""
from __future__ import annotations

import asyncio
import os

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from . import problems as store
from .sandbox import SandboxError, Workspace, compile_cpp, run_binary, trace_binary

MAX_CODE_BYTES = 100_000
MAX_TRACE_STEPS = int(os.environ.get("CPJUDGE_MAX_STEPS", "2000"))
# Cap the size of custom problems' inline test cases so a single submission
# cannot flood the sandbox with an unbounded list of tests or gigantic payloads.
MAX_CUSTOM_TESTS = int(os.environ.get("CPJUDGE_MAX_CUSTOM_TESTS", "10"))
MAX_CUSTOM_TEST_FIELD_CHARS = int(os.environ.get("CPJUDGE_MAX_CUSTOM_TEST_CHARS", "1000"))
CONCURRENCY = int(os.environ.get("CPJUDGE_CONCURRENCY", "2"))

app = FastAPI(title="CP Judge & Visual Tracer")
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.environ.get("CPJUDGE_ALLOW_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)

_semaphore = asyncio.Semaphore(CONCURRENCY)


@app.on_event("startup")
def _startup() -> None:
    store.init_db()


class SubmissionIn(BaseModel):
    code: str = Field(max_length=MAX_CODE_BYTES)
    problem_id: str
    starter: str | None = None
    tests: list[dict] | None = None


class TraceIn(BaseModel):
    code: str = Field(max_length=MAX_CODE_BYTES)
    input: str = ""
    max_steps: int = MAX_TRACE_STEPS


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
            # Allow absent/None only for hidden tests; hidden is optional but
            # treat a missing value as empty (valid).
            if value is None:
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


async def _judge(payload: SubmissionIn) -> dict:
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
            elif normalize(run.stdout) == normalize(test["expected"]):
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

        store.save_submission(payload.problem_id, payload.code, verdict, results)
        return {"verdict": verdict, "compiler_output": compiler_output, "results": results}


@app.post("/api/submissions")
async def api_submissions(payload: SubmissionIn):
    async with _semaphore:
        try:
            return await _judge(payload)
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
                        "steps": [], "truncated": False, "stdout": ""}

            steps = max(1, min(payload.max_steps, MAX_TRACE_STEPS))
            trace = await asyncio.to_thread(trace_binary, ws, payload.input, steps)
            trace.setdefault("steps", [])
            trace.setdefault("truncated", False)
            trace["compiler_output"] = compiler_output
            trace["source"] = payload.code
            return trace
