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
            resource.setrlimit(resource.RLIMIT_NPROC, (1024, 1024))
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

    stdout, trunc = _clip(proc.stdout)
    stderr, _ = _clip(proc.stderr)
    # `timeout` reports 124 (or 137 when SIGKILLed) on expiry.
    timed_out = proc.returncode in (124, 137)
    return RunResult(proc.returncode, stdout, stderr, timed_out, trunc)


def trace_binary(ws: Workspace, stdin_data: str, max_steps: int,
                 memory_mb: int = 512,
                 timeout_s: int = int(os.environ.get("CPJUDGE_TRACE_TIMEOUT", "120"))) -> dict:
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


    raw, _ = _clip(proc.stdout)
    try:
        return json.loads(raw or "{}")
    except json.JSONDecodeError:
        err, _ = _clip(proc.stderr)
        return {"steps": [], "truncated": False, "stdout": "",
                "error": err or "Tracer produced no output."}
