"""Docker-based sandbox: each request gets a throwaway, network-less,
memory- and CPU-limited container running as an unprivileged user. Compilation
and executions share that container; nothing runs on the host in Docker mode.
"""
from __future__ import annotations

import hashlib
import json
import os
import shutil
import subprocess
import tempfile
import threading
from dataclasses import dataclass

IMAGE = os.environ.get("CPJUDGE_IMAGE", "cpjudge-runner")
COMPILE_TIMEOUT = int(os.environ.get("CPJUDGE_COMPILE_TIMEOUT", "30"))
MAX_OUTPUT_BYTES = 256 * 1024
MAX_TRACE_OUTPUT_BYTES = 16 * 1024 * 1024
MAX_WORK_FILE_BYTES = 64 * 1024 * 1024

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
COMPILE_CACHE_DIR = os.environ.get(
    "CPJUDGE_COMPILE_CACHE_DIR",
    os.path.join(tempfile.gettempdir(), "cpjudge-compile-cache"),
)
COMPILE_CACHE_MAX_BYTES = int(os.environ.get("CPJUDGE_COMPILE_CACHE_MAX_BYTES", str(128 * 1024 * 1024)))
_IMAGE_ID: str | None = None
_REAP_AND_EXEC = (
    "import os, signal, sys\n"
    "me = os.getpid()\n"
    "for name in os.listdir('/proc'):\n"
    "    if name.isdigit() and int(name) not in (1, me):\n"
    "        try: os.kill(int(name), signal.SIGKILL)\n"
    "        except OSError: pass\n"
    "os.execvp(sys.argv[1], sys.argv[1:])\n"
)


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


def _bounded_run(args: list[str], timeout: float, stdin_data: str | None = None,
                 stdout_limit: int = MAX_OUTPUT_BYTES) -> subprocess.CompletedProcess:
    """Drain both pipes concurrently, retaining at most limit+1 bytes each.

    The extra byte preserves the existing truncation signal. The Docker CLI
    still drains output until the command finishes or its timeout expires;
    a noisy submission cannot allocate unbounded memory in the API process.
    """
    proc = subprocess.Popen(args, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                            stderr=subprocess.PIPE)
    captured = [bytearray(), bytearray()]
    errors = []

    def drain(pipe, target, limit):
        try:
            while True:
                chunk = pipe.read1(64 * 1024)
                if not chunk:
                    break
                remaining = limit + 1 - len(target)
                if remaining > 0:
                    target.extend(chunk[:remaining])
        except OSError as exc:
            errors.append(exc)
        finally:
            pipe.close()

    def feed():
        try:
            if stdin_data is not None:
                proc.stdin.write(stdin_data.encode())
        except BrokenPipeError:
            pass
        finally:
            try:
                proc.stdin.close()
            except BrokenPipeError:
                pass

    workers = [
        threading.Thread(target=drain, args=(proc.stdout, captured[0], stdout_limit), daemon=True),
        threading.Thread(target=drain, args=(proc.stderr, captured[1], MAX_OUTPUT_BYTES), daemon=True),
        threading.Thread(target=feed, daemon=True),
    ]
    for worker in workers:
        worker.start()
    try:
        proc.wait(timeout=timeout)
    except BaseException:
        if proc.poll() is None:
            proc.kill()
        proc.wait()
        raise
    finally:
        for worker in workers:
            worker.join()
    if errors:
        raise errors[0]
    return subprocess.CompletedProcess(args, proc.returncode, bytes(captured[0]), bytes(captured[1]))


def _docker(args: list[str], timeout: float,
            stdin_data: str | None = None) -> subprocess.CompletedProcess:
    # Traces contain structured JSON, which needs a separate, larger bound.
    limit = MAX_TRACE_OUTPUT_BYTES if "/opt/trace_runner.py" in args else MAX_OUTPUT_BYTES
    return _bounded_run(["docker", *args], timeout, stdin_data, limit)


def _clip(raw: bytes) -> tuple[str, bool]:
    truncated = len(raw) > MAX_OUTPUT_BYTES
    return raw[:MAX_OUTPUT_BYTES].decode("utf-8", "replace"), truncated


class Workspace:
    """Temp dir and one reusable Docker container, both wiped afterwards."""

    def __init__(self, code: str):
        self.dir = tempfile.mkdtemp(prefix="cpjudge-")
        self._code = code
        os.chmod(self.dir, 0o777)
        with open(os.path.join(self.dir, "main.cpp"), "w", encoding="utf-8") as fh:
            fh.write(code)
        self._container_id: str | None = None
        self._memory = "512m"
        self._needs_reap = False
        self._state_lock = threading.Lock()
        self._startup_done = threading.Event()
        self._startup_done.set()
        self._closed = False

    def write(self, name: str, content: str) -> str:
        path = os.path.join(self.dir, name)
        with open(path, "w", encoding="utf-8") as fh:
            fh.write(content)
        os.chmod(path, 0o644)
        return "/work/" + name

    def _start(self) -> None:
        with self._state_lock:
            if self._closed:
                raise SandboxError(
                    "Sandboxed execution is unavailable: request container is closed"
                )
            if self._container_id is not None:
                return
            self._startup_done.clear()
        try:
            try:
                proc = _docker([
                    "run", "-d", "--rm",
                    "--network", "none",
                    "--memory", self._memory,
                    "--memory-swap", self._memory,
                    "--cpus", "1",
                    "--pids-limit", "128",
                    "--ulimit", f"fsize={MAX_WORK_FILE_BYTES}:{MAX_WORK_FILE_BYTES}",
                    "--log-driver", "none",
                    "--cap-drop", "ALL",
                    "--security-opt", "no-new-privileges",
                    "--read-only",
                    "--tmpfs", "/tmp:rw,size=32m,noexec",
                    "-v", f"{self.dir}:/work",
                    "-w", "/work",
                    IMAGE,
                    "sleep", "infinity",
                ], timeout=15)
            except (OSError, subprocess.SubprocessError) as exc:
                raise SandboxError(
                    "Sandboxed execution is unavailable: Docker is required"
                ) from exc
            container_id = proc.stdout.decode("utf-8", "replace").strip()
            if proc.returncode != 0 or not container_id:
                detail, _ = _clip(proc.stderr)
                suffix = f": {detail.strip()}" if detail.strip() else ""
                raise SandboxError(f"Sandboxed execution is unavailable{suffix}")
            with self._state_lock:
                self._container_id = container_id
        finally:
            self._startup_done.set()

    def execute(self, args: list[str], timeout: float,
                stdin_data: str | None = None) -> subprocess.CompletedProcess:
        self._start()
        command = args
        if self._needs_reap:
            # Python replaces itself with `timeout`, so reaping leftovers adds no
            # extra Docker exec and cannot change the executed program's stdin.
            command = ["python3", "-c", _REAP_AND_EXEC, *args]
            self._needs_reap = False
        return _docker(
            ["exec", "-i", self._container_id, *command],
            timeout=timeout,
            stdin_data=stdin_data,
        )

    def set_memory(self, memory_mb: int) -> None:
        """Retain the old per-operation cgroup limit despite container reuse."""
        self._start()
        memory = f"{memory_mb}m"
        if memory == self._memory:
            return
        try:
            proc = _docker([
                "update", "--memory", memory, "--memory-swap", memory,
                self._container_id,
            ], timeout=10)
        except (OSError, subprocess.SubprocessError) as exc:
            raise SandboxError(
                "Sandboxed execution is unavailable: Docker is required"
            ) from exc
        if proc.returncode != 0:
            detail, _ = _clip(proc.stderr)
            suffix = f": {detail.strip()}" if detail.strip() else ""
            raise SandboxError(f"Sandbox memory limit could not be applied{suffix}")
        self._memory = memory

    def cleanup(self):
        with self._state_lock:
            self._closed = True
        # Cancellation returns the async request to this cleanup while its worker
        # thread may still be starting Docker. Wait for that ID before deciding
        # there is nothing to remove; _closed also prevents any later start.
        self._startup_done.wait()
        with self._state_lock:
            container_id, self._container_id = self._container_id, None
        if container_id is not None:
            try:
                _docker(["rm", "-f", container_id], timeout=10)
            except (OSError, subprocess.SubprocessError):
                pass
        shutil.rmtree(self.dir, ignore_errors=True)

    def __enter__(self):
        return self

    def __exit__(self, *_):
        self.cleanup()


def _image_id() -> str | None:
    """Resolve once per backend process; image changes normally accompany a restart."""
    global _IMAGE_ID
    if _IMAGE_ID is None:
        try:
            proc = _docker(["image", "inspect", "--format", "{{.Id}}", IMAGE], timeout=10)
        except (OSError, subprocess.SubprocessError):
            return None
        if proc.returncode == 0:
            image_id = proc.stdout.decode("utf-8", "replace").strip()
            if image_id:
                _IMAGE_ID = image_id
    return _IMAGE_ID


def _cache_path(ws: Workspace) -> str | None:
    image_id = _image_id()
    if image_id is None or COMPILE_CACHE_MAX_BYTES <= 0:
        return None
    digest = hashlib.sha256()
    digest.update(image_id.encode())
    for flag in COMPILE_FLAGS:
        digest.update(b"\0")
        digest.update(flag.encode())
    digest.update(b"\0")
    digest.update(ws._code.encode("utf-8"))
    return os.path.join(COMPILE_CACHE_DIR, digest.hexdigest() + ".cache")


def _load_cached_compile(ws: Workspace) -> tuple[bool, str] | None:
    path = _cache_path(ws)
    if path is None:
        return None
    try:
        with open(path, "rb") as cached:
            size = cached.read(4)
            if len(size) != 4:
                return None
            stderr_size = int.from_bytes(size, "big")
            if stderr_size > MAX_OUTPUT_BYTES * 3:
                return None
            stderr = cached.read(stderr_size).decode("utf-8", "replace")
            with open(os.path.join(ws.dir, "prog"), "wb") as output:
                shutil.copyfileobj(cached, output)
        os.chmod(os.path.join(ws.dir, "prog"), 0o755)
        return True, stderr
    except OSError:
        return None


def _store_cached_compile(ws: Workspace, stderr: str) -> None:
    """Atomically cache one binary plus its diagnostics, then enforce a byte cap."""
    path = _cache_path(ws)
    if path is None:
        return
    temp_path = None
    try:
        os.makedirs(COMPILE_CACHE_DIR, exist_ok=True)
        fd, temp_path = tempfile.mkstemp(prefix=".tmp-", dir=COMPILE_CACHE_DIR)
        stderr_bytes = stderr.encode("utf-8")
        with os.fdopen(fd, "wb") as output:
            output.write(len(stderr_bytes).to_bytes(4, "big"))
            output.write(stderr_bytes)
            with open(os.path.join(ws.dir, "prog"), "rb") as binary:
                shutil.copyfileobj(binary, output)
        os.replace(temp_path, path)
        temp_path = None

        entries = []
        for name in os.listdir(COMPILE_CACHE_DIR):
            if not name.endswith(".cache"):
                continue
            entry = os.path.join(COMPILE_CACHE_DIR, name)
            try:
                stat = os.stat(entry)
                entries.append((stat.st_mtime, stat.st_size, entry))
            except OSError:
                pass
        total = sum(size for _, size, _ in entries)
        for _, size, entry in sorted(entries):
            if total <= COMPILE_CACHE_MAX_BYTES:
                break
            try:
                os.remove(entry)
                total -= size
            except OSError:
                pass
    except OSError:
        pass
    finally:
        if temp_path is not None:
            try:
                os.remove(temp_path)
            except OSError:
                pass


def compile_cpp(ws: Workspace) -> tuple[bool, str]:
    """Returns (ok, compiler_stderr)."""
    _ensure_local_allowed()
    if MODE != "local":
        cached = _load_cached_compile(ws)
        if cached is not None:
            return cached
    try:
        if MODE == "local":
            proc = _local(
                ws.dir,
                ["g++", *COMPILE_FLAGS, "main.cpp", "-o", "prog"],
                memory_mb=2048,
                timeout=COMPILE_TIMEOUT,
            )
        else:
            proc = ws.execute(
                ["timeout", str(COMPILE_TIMEOUT), "g++", *COMPILE_FLAGS, "main.cpp", "-o", "prog"],
                timeout=COMPILE_TIMEOUT + 10,
            )
    except subprocess.TimeoutExpired:
        return False, "Compilation timed out."
    except FileNotFoundError as exc:  # docker / g++ missing
        raise SandboxError("Compiler sandbox is not available on this host") from exc

    stderr, _ = _clip(proc.stderr)
    ok = proc.returncode == 0
    if ok and MODE != "local":
        _store_cached_compile(ws, stderr)
    return ok, stderr


def compile_diagnostic_cpp(ws: Workspace) -> tuple[bool, str]:
    """Compile with opt-in diagnostic instrumentation; judge flags stay unchanged."""
    _ensure_local_allowed()
    flags = ["-std=c++17", "-g", "-O1", "-fno-omit-frame-pointer",
             "-fno-pie", "-no-pie",
             "-fsanitize=address,undefined", "-fno-sanitize-recover=undefined",
             "-D_GLIBCXX_ASSERTIONS"]
    try:
        if MODE == "local":
            proc = _local(ws.dir, ["g++", *flags, "main.cpp", "-o", "prog"],
                          memory_mb=2048, timeout=COMPILE_TIMEOUT)
        else:
            proc = ws.execute(["timeout", str(COMPILE_TIMEOUT), "g++", *flags,
                               "main.cpp", "-o", "prog"], timeout=COMPILE_TIMEOUT + 10)
    except subprocess.TimeoutExpired:
        return False, "Compilation timed out."
    except FileNotFoundError as exc:
        raise SandboxError("Compiler sandbox is not available on this host") from exc
    stderr, _ = _clip(proc.stderr)
    return proc.returncode == 0, stderr


def run_diagnostic_binary(ws: Workspace, stdin_data: str, timeout_s: float,
                          memory_mb: int = 256) -> RunResult:
    """Run the instrumented binary with leak checks disabled."""
    _ensure_local_allowed()
    env = ["env", "ASAN_OPTIONS=detect_leaks=0"]
    try:
        if MODE == "local":
            proc = _local(ws.dir, [*env, "./prog"], memory_mb=memory_mb,
                          timeout=timeout_s, stdin_data=stdin_data)
        else:
            try:
                ws.set_memory(memory_mb)
                proc = ws.execute([*env, "timeout", "-s", "KILL", str(timeout_s), "./prog"],
                                  timeout=max(1, int(timeout_s) + 1) + 10,
                                  stdin_data=stdin_data)
            finally:
                ws._needs_reap = True
    except subprocess.TimeoutExpired:
        return RunResult(-1, "", "", True, False)
    except FileNotFoundError as exc:
        raise SandboxError("Sandboxed execution is unavailable: Docker is required") from exc
    stdout, trunc = _clip(proc.stdout)
    stderr, _ = _clip(proc.stderr)
    return RunResult(proc.returncode, stdout, stderr,
                     proc.returncode in (124, 137), trunc)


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
            # Reap in the next test's exec, not after the final one: request
            # cleanup already destroys the container and any remaining processes.
            try:
                ws.set_memory(memory_mb)
                proc = ws.execute(
                    ["timeout", "-s", "KILL", str(time_limit_s), "./prog"],
                    timeout=hard + 10,
                    stdin_data=stdin_data,
                )
            finally:
                ws._needs_reap = True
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
            ws.set_memory(memory_mb)
            proc = ws.execute(
                ["timeout", "-s", "KILL", str(timeout_s), "python3", "/opt/trace_runner.py",
                 "/work/prog", "/work/input.txt", str(max_steps)],
                timeout=timeout_s + 15,
            )
    except subprocess.TimeoutExpired:
        return {"steps": [], "truncated": True, "stdout": "",
                "error": "Tracing timed out."}
    except FileNotFoundError as exc:  # docker binary missing at trace time
        raise SandboxError(
            "Sandboxed execution is unavailable: Docker is required"
        ) from exc

    if proc.returncode in (124, 137):
        return {"steps": [], "truncated": True, "stdout": "",
                "error": "Tracing timed out."}

    if len(proc.stdout) > MAX_TRACE_OUTPUT_BYTES:
        return {"steps": [], "truncated": True, "stdout": "",
                "error": "Trace exceeded the output limit."}
    raw = proc.stdout.decode("utf-8", "replace")
    err, _ = _clip(proc.stderr)
    if not raw.strip():
        error = err.strip() or (
            f"Tracer exited with code {proc.returncode} and produced no output."
            if proc.returncode else "Tracer produced no output."
        )
        return {"steps": [], "truncated": False, "stdout": "", "error": error}
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        return {"steps": [], "truncated": False, "stdout": "",
                "error": err.strip() or "Tracer produced invalid or truncated output."}
