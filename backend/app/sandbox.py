"""Docker-based sandbox: every compile/run/trace happens in a throwaway,
network-less, memory- and CPU-limited container running as an unprivileged
user. Nothing is ever compiled or executed on the host.
"""
from __future__ import annotations

import json
import os
import shutil
import subprocess
import tempfile
from dataclasses import dataclass

IMAGE = os.environ.get("CPJUDGE_IMAGE", "cpjudge-runner")
COMPILE_TIMEOUT = int(os.environ.get("CPJUDGE_COMPILE_TIMEOUT", "30"))
MAX_OUTPUT_BYTES = 256 * 1024

# "docker" (default, production) or "local". Local mode runs g++/gdb directly on
# the host with rlimits instead of a container; it exists only for environments
# where the Docker daemon is unavailable (CI sandboxes, some dev machines).
MODE = os.environ.get("CPJUDGE_SANDBOX", "docker")
# Local mode is a double gate: it only engages when BOTH
# CPJUDGE_SANDBOX=local AND ALLOW_UNSANDBOXED_LOCAL_EXECUTION=true are set.
# Without the explicit opt-in, every sandboxed operation refuses with 503 —
# nothing is ever executed on the host silently.
LOCAL_EXEC_ALLOW = os.environ.get(
    "ALLOW_UNSANDBOXED_LOCAL_EXECUTION", ""
).strip().lower() == "true"
LOCAL_PYTHON = os.environ.get("CPJUDGE_PYTHON", "python3")
TRACE_RUNNER = os.environ.get(
    "CPJUDGE_TRACE_RUNNER",
    os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "runner", "trace_runner.py"),
)

COMPILE_FLAGS = ["-std=c++17", "-g", "-O0", "-fno-omit-frame-pointer"]


def _rlimits(memory_mb: int):
    def _apply():
        import resource

        soft = memory_mb * 1024 * 1024
        try:
            resource.setrlimit(resource.RLIMIT_AS, (soft, soft))
        except (ValueError, OSError):
            pass
        try:
            soft, hard = resource.getrlimit(resource.RLIMIT_NPROC)
            # Never lower NPROC below what this user already runs with — a
            # lower cap makes g++'s cc1plus/vfork chain fail with EAGAIN
            # ("Resource temporarily unavailable") on busy hosts.
            if soft != resource.RLIM_INFINITY:
                target = min(max(1024, soft), hard if hard != resource.RLIM_INFINITY else max(1024, soft))
                resource.setrlimit(resource.RLIMIT_NPROC, (target, target))
        except (ValueError, OSError):
            pass
        try:
            resource.setrlimit(resource.RLIMIT_FSIZE, (64 * 1024 * 1024, 64 * 1024 * 1024))
        except (ValueError, OSError):
            pass

    return _apply


def _local(workdir: str, args: list[str], memory_mb: int, timeout: int,
           stdin_data: str | None = None) -> subprocess.CompletedProcess:
    return subprocess.run(
        args,
        cwd=workdir,
        input=(stdin_data or "").encode(),
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        timeout=timeout,
        preexec_fn=_rlimits(memory_mb),
    )



class SandboxError(RuntimeError):
    pass


LOCAL_GATE_MSG = (
    "Sandboxed execution is unavailable: Docker is required "
    "(CPJUDGE_SANDBOX=local needs an explicit ALLOW_UNSANDBOXED_LOCAL_EXECUTION=true opt-in)"
)


def _ensure_local_allowed() -> None:
    """Second gate for local mode: refuse unless the opt-in env var is set.

    Called by every sandboxed operation (compile, run, trace) so local mode can
    never silently execute arbitrary code on the host.
    """
    if MODE == "local" and not LOCAL_EXEC_ALLOW:
        raise SandboxError(LOCAL_GATE_MSG)


@dataclass
class RunResult:
    exit_code: int
    stdout: str
    stderr: str
    timed_out: bool
    output_truncated: bool


def _docker(workdir: str, args: list[str], memory: str, cpus: str, timeout: int,
            stdin_data: str | None = None) -> subprocess.CompletedProcess:
    cmd = [
        "docker", "run", "-i", "--rm",
        "--network", "none",
        "--memory", memory,
        "--memory-swap", memory,
        "--cpus", cpus,
        "--pids-limit", "128",
        "--cap-drop", "ALL",
        "--security-opt", "no-new-privileges",
        "--read-only",
        "--tmpfs", "/tmp:rw,size=32m,noexec",
        "-v", f"{workdir}:/work",
        "-w", "/work",
        IMAGE,
    ] + args
    return subprocess.run(
        cmd,
        input=(stdin_data or "").encode(),
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        timeout=timeout,
    )


def _clip(raw: bytes) -> tuple[str, bool]:
    truncated = len(raw) > MAX_OUTPUT_BYTES
    return raw[:MAX_OUTPUT_BYTES].decode("utf-8", "replace"), truncated


class Workspace:
    """Temp dir shared with the container, wiped afterwards."""

    def __init__(self, code: str):
        self.dir = tempfile.mkdtemp(prefix="cpjudge-")
        os.chmod(self.dir, 0o777)
        with open(os.path.join(self.dir, "main.cpp"), "w") as fh:
            fh.write(code)

    def write(self, name: str, content: str) -> str:
        path = os.path.join(self.dir, name)
        with open(path, "w") as fh:
            fh.write(content)
        os.chmod(path, 0o644)
        return "/work/" + name

    def cleanup(self):
        shutil.rmtree(self.dir, ignore_errors=True)

    def __enter__(self):
        return self

    def __exit__(self, *_):
        self.cleanup()


def compile_cpp(ws: Workspace) -> tuple[bool, str]:
    """Returns (ok, compiler_stderr)."""
    _ensure_local_allowed()
    try:
        if MODE == "local":
            proc = _local(
                ws.dir,
                ["g++", *COMPILE_FLAGS, "main.cpp", "-o", "prog"],
                memory_mb=2048,
                timeout=COMPILE_TIMEOUT,
            )
        else:
            proc = _docker(
                ws.dir,
                ["timeout", str(COMPILE_TIMEOUT), "g++", *COMPILE_FLAGS, "main.cpp", "-o", "prog"],
                memory="512m",
                cpus="1",
                timeout=COMPILE_TIMEOUT + 10,
            )
    except subprocess.TimeoutExpired:
        return False, "Compilation timed out."
    except FileNotFoundError as exc:  # docker / g++ missing
        raise SandboxError("Compiler sandbox is not available on this host") from exc

    stderr, _ = _clip(proc.stderr)
    return proc.returncode == 0, stderr


def run_binary(ws: Workspace, stdin_data: str, time_limit_s: float,
               memory_mb: int) -> RunResult:
    hard = max(1, int(time_limit_s) + 1)
    _ensure_local_allowed()
    try:
        if MODE == "local":
            proc = _local(
                ws.dir,
                ["./prog"],
                memory_mb=memory_mb,
                timeout=max(1.0, time_limit_s),
                stdin_data=stdin_data,
            )
        else:
            proc = _docker(
                ws.dir,
                ["timeout", "-s", "KILL", str(time_limit_s), "./prog"],
                memory=f"{memory_mb}m",
                cpus="1",
                timeout=hard + 10,
                stdin_data=stdin_data,
            )
    except subprocess.TimeoutExpired:
        return RunResult(-1, "", "", True, False)
    except FileNotFoundError as exc:  # docker binary missing at run time
        # Same structured 503 path as the compile step: a disappearing Docker
        # binary between compile and run must not surface as a raw 500.
        raise SandboxError(
            "Sandboxed execution is unavailable: Docker is required"
        ) from exc

    stdout, trunc = _clip(proc.stdout)
    stderr, _ = _clip(proc.stderr)
    # `timeout` reports 124 (or 137 when SIGKILLed) on expiry.
    timed_out = proc.returncode in (124, 137)
    return RunResult(proc.returncode, stdout, stderr, timed_out, trunc)


def trace_binary(ws: Workspace, stdin_data: str, max_steps: int,
                 memory_mb: int = 512,
                 timeout_s: int = int(os.environ.get("CPJUDGE_TRACE_TIMEOUT", "120"))) -> dict:
    _ensure_local_allowed()
    ws.write("input.txt", stdin_data)
    try:
        if MODE == "local":
            proc = _local(
                ws.dir,
                [LOCAL_PYTHON, TRACE_RUNNER, os.path.join(ws.dir, "prog"),
                 os.path.join(ws.dir, "input.txt"), str(max_steps)],
                memory_mb=4096,
                timeout=timeout_s,
            )
        else:
            proc = _docker(
                ws.dir,
                ["timeout", "-s", "KILL", str(timeout_s), "python3", "/opt/trace_runner.py",
                 "/work/prog", "/work/input.txt", str(max_steps)],
                memory=f"{memory_mb}m",
                cpus="1",
                timeout=timeout_s + 15,
            )
    except subprocess.TimeoutExpired:
        return {"steps": [], "truncated": True, "stdout": "",
                "error": "Tracing timed out."}
    except FileNotFoundError as exc:  # docker binary missing at trace time
        raise SandboxError(
            "Sandboxed execution is unavailable: Docker is required"
        ) from exc


    raw, _ = _clip(proc.stdout)
    try:
        return json.loads(raw or "{}")
    except json.JSONDecodeError:
        err, _ = _clip(proc.stderr)
        return {"steps": [], "truncated": False, "stdout": "",
                "error": err or "Tracer produced no output."}
