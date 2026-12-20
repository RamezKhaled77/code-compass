"""Judge verdict logic with the sandbox stubbed out.

Verifies the verdict mapping and the "a failing verdict is never an HTTP
error" policy without needing Docker — these run in the no-Docker subset.
"""
import pytest

import helpers
from app.sandbox import RunResult


def _patch_pipeline(monkeypatch, run_result=None, compile_result=(True, "")):
    import app.main as main_mod

    monkeypatch.setattr(main_mod, "compile_cpp", lambda ws: compile_result)
    if run_result is not None:
        monkeypatch.setattr(main_mod, "run_binary", lambda *a, **k: run_result)


def _trace_result(monkeypatch, *, returncode=0, stdout=b"", stderr=b""):
    import subprocess
    from types import SimpleNamespace

    import app.sandbox as sandbox

    monkeypatch.setattr(sandbox, "MODE", "docker")
    proc = subprocess.CompletedProcess(
        args=[], returncode=returncode, stdout=stdout, stderr=stderr
    )
    workspace = SimpleNamespace(
        write=lambda *args: None,
        set_memory=lambda *args: None,
        execute=lambda *args, **kwargs: proc,
    )
    return sandbox.trace_binary(workspace, "", 100)


@pytest.mark.parametrize(
    "run_result, expected_verdict",
    [
        (RunResult(0, "1\n", "", False, False), "AC"),
        (RunResult(0, "wrong\n", "", False, False), "WA"),
        (RunResult(7, "", "", False, False), "RE"),
        (RunResult(137, "", "", True, False), "TLE"),
    ],
)
def test_every_verdict_is_http_200(client, monkeypatch, run_result, expected_verdict):
    """A failing verdict is a valid request: always HTTP 200 with the verdict
    in the body, never a 4xx/5xx."""
    _patch_pipeline(monkeypatch, run_result=run_result)
    r = client.post(
        "/api/submissions",
        json=helpers.custom_body(helpers.SUM_TWO, [{"input": "1", "expected": "1"}]),
    )
    assert r.status_code == 200
    body = r.json()
    assert body["verdict"] == expected_verdict
    assert body["results"][0]["status"] == expected_verdict


def test_compile_failure_is_200_with_ce(client, monkeypatch):
    _patch_pipeline(monkeypatch, compile_result=(False, "g++: error: expected ;"))
    r = client.post(
        "/api/submissions",
        json=helpers.custom_body(helpers.COMPILE_ERROR, [{"input": "1", "expected": "1"}]),
    )
    assert r.status_code == 200
    body = r.json()
    assert body["verdict"] == "CE"
    assert body["compiler_output"]
    assert body["results"] == []


def test_first_failing_verdict_wins(client, monkeypatch):
    import app.main as main_mod

    outcomes = iter([
        RunResult(0, "wrong", "", False, False),   # WA on test 1
        RunResult(7, "", "", False, False),        # RE on test 2
    ])
    monkeypatch.setattr(main_mod, "compile_cpp", lambda ws: (True, ""))
    monkeypatch.setattr(main_mod, "run_binary", lambda *a, **k: next(outcomes))
    r = client.post(
        "/api/submissions",
        json=helpers.custom_body(
            helpers.SUM_TWO,
            [{"input": "1", "expected": "1"}, {"input": "2", "expected": "2"}],
        ),
    )
    assert r.status_code == 200
    body = r.json()
    assert body["verdict"] == "WA"
    assert body["results"][0]["status"] == "WA"
    assert body["results"][1]["status"] == "RE"


def test_missing_expected_normalized_to_empty_string(client, monkeypatch):
    """A custom test omitting `expected` used to crash the judge with a raw
    500 (normalize(None)). It must instead be coerced to "" and judged."""
    _patch_pipeline(monkeypatch, run_result=RunResult(0, "", "", False, False))
    r = client.post(
        "/api/submissions",
        json=helpers.custom_body(helpers.NO_OUTPUT, [{"input": "5\n"}]),
    )
    assert r.status_code == 200
    body = r.json()
    assert body["verdict"] == "AC"
    assert body["results"][0]["expected"] == ""
    assert body["results"][0]["input"] == "5\n"


def test_workspace_writes_source_and_stdin_as_utf8():
    from pathlib import Path

    import app.sandbox as sandbox

    code = "int main() { return 0; } // em dash —; Arabic ش; emoji 🚀"
    stdin_data = "input — ش 🚀"
    with sandbox.Workspace(code) as ws:
        workspace_dir = Path(ws.dir)
        ws.write("input.txt", stdin_data)
        assert (workspace_dir / "main.cpp").read_bytes() == code.encode("utf-8")
        assert (workspace_dir / "input.txt").read_bytes() == stdin_data.encode("utf-8")
    assert not workspace_dir.exists()


def test_compile_cache_is_byte_bounded(monkeypatch, tmp_path):
    """Committed cache entries are pruned to the configured byte budget."""
    import os

    import app.sandbox as sandbox

    monkeypatch.setattr(sandbox, "COMPILE_CACHE_DIR", str(tmp_path))
    monkeypatch.setattr(sandbox, "COMPILE_CACHE_MAX_BYTES", 1024)
    monkeypatch.setattr(sandbox, "_IMAGE_ID", "test-image-id")
    for index in range(3):
        with sandbox.Workspace(f"int main() {{ return {index}; }}") as ws:
            with open(os.path.join(ws.dir, "prog"), "wb") as binary:
                binary.write(bytes([index + 1]) * 800)
            sandbox._store_cached_compile(ws, "")

    entries = list(tmp_path.glob("*.cache"))
    assert entries
    assert sum(entry.stat().st_size for entry in entries) <= 1024


def test_cleanup_waits_for_inflight_container_start(monkeypatch, tmp_path):
    """Cancellation cannot race a late docker-run ID assignment and leak it."""
    import subprocess
    import threading
    import time

    import app.sandbox as sandbox

    monkeypatch.setattr(sandbox, "COMPILE_CACHE_DIR", str(tmp_path))
    monkeypatch.setattr(sandbox, "_IMAGE_ID", "test-image-id")
    start_entered = threading.Event()
    allow_start = threading.Event()
    removals = []

    def fake_docker(args, timeout, stdin_data=None):
        if args[0] == "run":
            start_entered.set()
            assert allow_start.wait(timeout=5), "test did not release docker run"
            return subprocess.CompletedProcess(args, 0, stdout=b"container-123\n", stderr=b"")
        if args[0] == "rm":
            removals.append(args)
        return subprocess.CompletedProcess(args, 0, stdout=b"", stderr=b"")

    monkeypatch.setattr(sandbox, "_docker", fake_docker)
    ws = sandbox.Workspace("int main() { return 0; }")
    compile_results, errors = [], []

    def compile_in_worker():
        try:
            compile_results.append(sandbox.compile_cpp(ws))
        except BaseException as exc:
            errors.append(exc)

    worker = threading.Thread(target=compile_in_worker)
    worker.start()
    assert start_entered.wait(timeout=5), "docker run was not entered"

    cleaner = threading.Thread(target=ws.cleanup)
    cleaner.start()
    deadline = time.monotonic() + 5
    while True:
        with ws._state_lock:
            closed = ws._closed
        if closed:
            break
        assert time.monotonic() < deadline, "cleanup did not begin closing"
        time.sleep(0.001)
    assert cleaner.is_alive(), "cleanup returned before docker run finished"

    allow_start.set()
    worker.join(timeout=5)
    cleaner.join(timeout=5)
    assert not worker.is_alive() and not cleaner.is_alive()
    assert not errors
    assert compile_results == [(True, "")]
    assert removals == [["rm", "-f", "container-123"]]

    ws.cleanup()  # idempotent; no second removal or "no such container" error
    assert removals == [["rm", "-f", "container-123"]]


@pytest.mark.parametrize("returncode", [124, 137])
def test_trace_inner_timeout_returns_structured_timeout(monkeypatch, returncode):
    result = _trace_result(
        monkeypatch,
        returncode=returncode,
        stdout=b'{"steps": [{"line": 1}]}',
        stderr=b"timeout",
    )
    assert result == {
        "steps": [],
        "truncated": True,
        "stdout": "",
        "error": "Tracing timed out.",
    }


@pytest.mark.parametrize(
    ("returncode", "stderr", "expected_error"),
    [
        (1, b"gdb: startup failed\n", "gdb: startup failed"),
        (2, b"", "Tracer exited with code 2 and produced no output."),
    ],
)
def test_trace_empty_stdout_reports_process_error(
    monkeypatch, returncode, stderr, expected_error
):
    result = _trace_result(
        monkeypatch, returncode=returncode, stdout=b" \n\t", stderr=stderr
    )
    assert result == {
        "steps": [],
        "truncated": False,
        "stdout": "",
        "error": expected_error,
    }


def test_trace_invalid_json_reports_decode_failure(monkeypatch):
    result = _trace_result(monkeypatch, stdout=b'{"steps": [')
    assert result == {
        "steps": [],
        "truncated": False,
        "stdout": "",
        "error": "Tracer produced invalid or truncated output.",
    }


def test_trace_decodes_large_valid_json_without_clipping(monkeypatch):
    import json

    import app.sandbox as sandbox

    payload = {
        "steps": [{"line": 1}],
        "truncated": False,
        "stdout": "x" * sandbox.MAX_OUTPUT_BYTES,
    }
    raw = json.dumps(payload).encode()
    assert len(raw) > sandbox.MAX_OUTPUT_BYTES

    result = _trace_result(monkeypatch, stdout=raw)
    assert result == payload


def test_truncated_matching_prefix_is_not_accepted(client, monkeypatch):
    _patch_pipeline(monkeypatch, run_result=RunResult(0, "1", "", False, True))
    response = client.post(
        "/api/submissions",
        json=helpers.custom_body(helpers.SUM_TWO, [{"input": "1", "expected": "1"}]),
    )
    assert response.status_code == 200
    assert response.json()["verdict"] == "WA"
    assert response.json()["results"][0]["output_truncated"] is True


def test_trace_output_limit_returns_structured_error(monkeypatch):
    import app.sandbox as sandbox
    monkeypatch.setattr(sandbox, "MAX_TRACE_OUTPUT_BYTES", 128)
    result = _trace_result(monkeypatch, stdout=b"x" * 129)
    assert result == {"steps": [], "truncated": True, "stdout": "",
                      "error": "Trace exceeded the output limit."}
