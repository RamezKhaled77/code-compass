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
