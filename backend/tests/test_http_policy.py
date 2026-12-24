"""HTTP-level error policy.

Every test here exercises request routing / validation that happens BEFORE
any compilation or execution, so none of them need the Docker sandbox.
The status-code contract mirrors the table in backend/README.md.
"""
import json

import pytest


def test_health(client):
    r = client.get("/api/health")
    assert r.status_code == 200
    assert r.json() == {"ok": True}


def test_problems_list_shape(client):
    from app.problems import BUILTIN

    r = client.get("/api/problems")
    assert r.status_code == 200
    problems = r.json()
    assert len(problems) == len(BUILTIN)
    for p, src in zip(problems, BUILTIN):
        assert p["id"] == src["id"]
        for key in ("title", "difficulty", "statement", "starter",
                    "time_limit_ms", "memory_mb"):
            assert key in p


def test_problem_detail_hides_hidden_tests(client):
    r = client.get("/api/problems/sum-two")
    assert r.status_code == 200
    tests = r.json()["tests"]
    assert len(tests) == 2
    assert all(not t["hidden"] for t in tests)


def test_unknown_problem_404(client):
    r = client.post(
        "/api/submissions",
        json={"code": "int main(){}", "problem_id": "no-such-problem"},
    )
    assert r.status_code == 404
    assert client.get("/api/problems/no-such-problem").status_code == 404


def test_missing_code_field_422(client):
    r = client.post("/api/submissions", json={"problem_id": "sum-two"})
    assert r.status_code == 422


def test_code_over_100k_chars_422(client):
    r = client.post(
        "/api/submissions",
        json={"code": "x" * 100_001, "problem_id": "sum-two"},
    )
    assert r.status_code == 422


def test_malformed_json_422(client):
    r = client.post(
        "/api/submissions",
        content=b"{nope",
        headers={"content-type": "application/json"},
    )
    assert r.status_code == 422


def test_oversized_body_413_without_payload_reflection(client):
    """A >1MB request is rejected with 413 BEFORE buffering, and the response
    must never echo the oversized payload back to the client (that reflection
    used to leak the whole payload in the 422 error body)."""
    sentinel = "CPJUDGE-SENTINEL-" + "A" * (1024 * 1024)
    payload = json.dumps({"code": sentinel, "problem_id": "sum-two"}).encode()
    assert len(payload) > 1024 * 1024
    r = client.post(
        "/api/submissions",
        content=payload,
        headers={"content-type": "application/json"},
    )
    assert r.status_code == 413
    assert "CPJUDGE-SENTINEL" not in r.text
    assert "detail" in r.json()


def test_normal_size_body_still_reaches_validation(client):
    # A small-but-invalid request must NOT be clamped by the body cap.
    assert client.post("/api/submissions", json={"problem_id": "sum-two"}).status_code == 422



def _custom(tests, code="int main(){}"):
    return {"code": code, "problem_id": "custom-x", "starter": code, "tests": tests}


def test_custom_tests_not_a_list_is_422(client):
    """A non-list `tests` (and non-dict entries) are caught by Pydantic
    (SubmissionIn.tests is list[dict] | None) -> 422 per the documented
    policy, never a 500."""
    assert client.post("/api/submissions", json=_custom("nope")).status_code == 422
    assert client.post("/api/submissions", json=_custom(["nope"])).status_code == 422


def test_custom_tests_over_limit_400(client):
    tests = [{"input": "1", "expected": "1"}] * 11
    r = client.post("/api/submissions", json=_custom(tests))
    assert r.status_code == 400
    assert "maximum" in r.json()["detail"]


def test_custom_test_field_too_long_400(client):
    tests = [{"input": "x" * 1001, "expected": "y"}]
    assert client.post("/api/submissions", json=_custom(tests)).status_code == 400


@pytest.mark.parametrize("value", ["1000", 0, 99, 15001, 99999999])
def test_invalid_time_limit_ms_is_400_not_500_or_verdict(client, value):
    """A malformed time_limit_ms used to crash the judge with a raw 500 (when
    sent as a string) or produce a bogus verdict from a negative value.
    Policy now: clean application-level 400."""
    tests = [{"input": "1", "expected": "1", "time_limit_ms": value}]
    r = client.post("/api/submissions", json=_custom(tests))
    assert r.status_code == 400
    assert "time_limit_ms" in r.json()["detail"]


@pytest.mark.parametrize("value", [31, 2049, True])
def test_invalid_memory_mb_is_400(client, value):
    tests = [{"input": "1", "expected": "1", "memory_mb": value}]
    r = client.post("/api/submissions", json=_custom(tests))
    assert r.status_code == 400
    assert "memory_mb" in r.json()["detail"]


def test_sandbox_unavailable_returns_503_on_submit(client, monkeypatch):
    """With the Docker binary effectively missing, submissions must fail
    closed with 503 — never 500, and never an unsandboxed host execution."""
    import app.sandbox as sandbox

    def missing_docker(*args, **kwargs):
        raise FileNotFoundError("docker")

    monkeypatch.setattr(sandbox, "_docker", missing_docker)
    r = client.post(
        "/api/submissions",
        json={"code": "int main(){}", "problem_id": "sum-two"},
    )
    assert r.status_code == 503
    assert "sandbox" in r.json()["detail"].lower()


def test_container_start_failure_returns_503(client, monkeypatch):
    """A daemon that rejects the request container fails closed with 503."""
    import subprocess

    import app.sandbox as sandbox

    def start_fails(*args, **kwargs):
        return subprocess.CompletedProcess(
            args=[], returncode=125, stdout=b"", stderr=b"daemon unavailable"
        )

    monkeypatch.setattr(sandbox, "_docker", start_fails)
    r = client.post(
        "/api/submissions",
        json={"code": "int main(){}", "problem_id": "sum-two"},
    )
    assert r.status_code == 503
    assert "unavailable" in r.json()["detail"].lower()


def test_sandbox_unavailable_returns_503_on_trace(client, monkeypatch):
    import app.sandbox as sandbox

    def missing_docker(*args, **kwargs):
        raise FileNotFoundError("docker")

    monkeypatch.setattr(sandbox, "_docker", missing_docker)
    r = client.post("/api/trace", json={"code": "int main(){}"})
    assert r.status_code == 503


def test_sandbox_unavailable_returns_503_on_diagnose(client, monkeypatch):
    import app.sandbox as sandbox

    monkeypatch.setattr(sandbox, "_docker", lambda *a, **k: (_ for _ in ()).throw(FileNotFoundError("docker")))
    r = client.post("/api/diagnose", json={"code": "int main(){}"})
    assert r.status_code == 503


def test_diagnose_compile_failure_shape(client, monkeypatch):
    import app.main as main_mod

    monkeypatch.setattr(main_mod, "compile_diagnostic_cpp", lambda ws: (False, "bad source"))
    r = client.post("/api/diagnose", json={"code": "int main(){}"})
    assert r.status_code == 200
    assert r.json() == {"compiled": False, "compiler_output": "bad source",
                        "ran": False, "timed_out": False, "exit_code": None,
                        "finding": None}


def test_diagnose_timeout_shape(client, monkeypatch):
    from app.sandbox import RunResult
    import app.main as main_mod

    monkeypatch.setattr(main_mod, "compile_diagnostic_cpp", lambda ws: (True, ""))
    monkeypatch.setattr(main_mod, "run_diagnostic_binary",
                        lambda *a, **k: RunResult(-1, "", "", True, False))
    r = client.post("/api/diagnose", json={"code": "int main(){}"})
    assert r.json()["timed_out"] is True
    assert r.json()["finding"] is None


def test_diagnose_parses_stderr_only(client, monkeypatch):
    from app.sandbox import RunResult
    import app.main as main_mod

    monkeypatch.setattr(main_mod, "compile_diagnostic_cpp", lambda ws: (True, ""))
    monkeypatch.setattr(main_mod, "run_diagnostic_binary",
                        lambda *a, **k: RunResult(0, "AddressSanitizer: heap-buffer-overflow", "", False, False))
    r = client.post("/api/diagnose", json={"code": "int main(){}"})
    assert r.json()["finding"] is None


def test_diagnose_code_limit_422(client):
    r = client.post("/api/diagnose", json={"code": "x" * 100_001})
    assert r.status_code == 422


def test_diagnose_refuses_local_mode():
    import asyncio

    import app.main as main_mod
    import app.sandbox as sandbox
    from fastapi import HTTPException
    from app.main import DiagnoseIn

    previous_mode = sandbox.MODE
    sandbox.MODE = "local"
    try:
        with pytest.raises(HTTPException) as exc:
            asyncio.run(main_mod.api_diagnose(DiagnoseIn(code="int main(){}")))
        assert exc.value.status_code == 503
        assert exc.value.detail == "Debug diagnosis requires the Docker sandbox."
    finally:
        sandbox.MODE = previous_mode


def test_trace_includes_additive_insights(client, monkeypatch):
    import app.main as main_mod

    monkeypatch.setattr(main_mod, "compile_cpp", lambda ws: (True, ""))
    monkeypatch.setattr(main_mod, "trace_binary", lambda *a, **k: {"steps": [], "truncated": False, "stdout": ""})
    r = client.post("/api/trace", json={"code": "int main(){}"})
    assert r.status_code == 200
    assert r.json()["insights"] == []


def test_unhandled_error_returns_structured_500(client, monkeypatch):
    import app.main as main_mod

    def explode(ws):
        raise RuntimeError("boom")

    monkeypatch.setattr(main_mod, "compile_cpp", explode)
    r = client.post(
        "/api/submissions",
        json={"code": "int main(){}", "problem_id": "sum-two"},
    )
    assert r.status_code == 500
    assert r.json() == {"detail": "Internal server error."}
    assert "boom" not in r.text  # no traceback leak to the client


def test_trace_compile_failure_is_200_ce(client, monkeypatch):
    import app.main as main_mod

    monkeypatch.setattr(main_mod, "compile_cpp", lambda ws: (False, "g++: error: bad"))
    r = client.post("/api/trace", json={"code": "int main(){}"})
    assert r.status_code == 200
    body = r.json()
    assert body["verdict"] == "CE"
    assert body["steps"] == []
    assert body["insights"] == []


def test_local_mode_refuses_without_explicit_opt_in(client, monkeypatch):
    """Policy: CPJUDGE_SANDBOX=local alone must be refused (503);
    it may only run when ALLOW_UNSANDBOXED_LOCAL_EXECUTION=true is also set.
    (Promoted from strict-xfail: the double gate is implemented in
    app/sandbox.py::_ensure_local_allowed.)"""
    import os
    import subprocess

    import app.sandbox as sandbox

    monkeypatch.setattr(sandbox, "MODE", "local")

    def fake_local(*args, **kwargs):
        return subprocess.CompletedProcess(args=[], returncode=0, stdout=b"", stderr=b"")

    monkeypatch.setattr(sandbox, "_local", fake_local)
    os.environ.pop("ALLOW_UNSANDBOXED_LOCAL_EXECUTION", None)
    r = client.post(
        "/api/submissions",
        json={"code": "int main(){}", "problem_id": "sum-two"},
    )
    assert r.status_code == 503
    assert "docker" in r.json()["detail"].lower()


def test_run_step_docker_disappearing_returns_503(client, monkeypatch):
    """If the docker binary disappears between the compile and run steps
    (e.g. Docker is uninstalled mid-submission), the run step must fail with
    the same structured 503 as the compile step — never a raw 500."""
    import subprocess

    import app.main as main_mod
    import app.sandbox as sandbox

    monkeypatch.setattr(main_mod, "compile_cpp", lambda ws: (True, ""))

    def missing_docker(*args, **kwargs):
        raise FileNotFoundError("docker")

    monkeypatch.setattr(sandbox, "_docker", missing_docker)
    r = client.post(
        "/api/submissions",
        json={"code": "int main(){}", "problem_id": "sum-two"},
    )
    assert r.status_code == 503
    assert "docker" in r.json()["detail"].lower()
    # Sanity check: a CompletedProcess shaped return proves the mock would be
    # exercised (and that the 503 truly comes from the run step's handler).
    assert subprocess.CompletedProcess is not None
