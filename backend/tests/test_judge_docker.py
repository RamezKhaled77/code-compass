"""Judge tests driving the REAL Docker sandbox (real compile + run containers).

These cover behaviour that only exists when code actually compiles and runs:
stdin plumbing, per-test-case execution, verdicts from real binaries, and
the compile-once-per-submission container budget.
"""
import pytest

import helpers
from app.problems import BUILTIN
from helpers import submit

pytestmark = pytest.mark.docker


@pytest.mark.parametrize("problem_id", [p["id"] for p in BUILTIN])
def test_builtin_problem_starter_is_accepted(client, problem_id):
    """Stage 3 regression, automated: all 13 built-in problems judge AC."""
    from app.problems import get_problem

    problem = get_problem(problem_id, include_hidden=True)
    r = submit(client, problem["starter"], problem_id)
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["verdict"] == "AC", body
    assert len(body["results"]) == len(problem["tests"])
    assert all(row["status"] == "AC" for row in body["results"])


def test_stdin_reaches_sandboxed_program(client):
    """Regression for stdin being dropped before it reached the container:
    an echo program must see exactly the input it is fed."""
    payload = helpers.custom_body(
        helpers.ECHO_STDIN,
        [{"input": "hello sandbox\nsecond line\n",
          "expected": "hello sandbox\nsecond line\n"}],
    )
    r = client.post("/api/submissions", json=payload)
    assert r.status_code == 200
    body = r.json()
    assert body["verdict"] == "AC", body
    assert body["results"][0]["actual"] == "hello sandbox\nsecond line\n"


def test_hidden_tests_are_masked_in_response(client):
    from app.problems import get_problem

    r = submit(client, get_problem("sum-two", include_hidden=True)["starter"], "sum-two")
    assert r.status_code == 200
    body = r.json()
    assert body["verdict"] == "AC"
    hidden_rows = [row for row in body["results"] if row["hidden"]]
    assert len(hidden_rows) == 1
    row = hidden_rows[0]
    assert row["input"] is None and row["expected"] is None and row["actual"] is None
    public_rows = [row for row in body["results"] if not row["hidden"]]
    assert public_rows and all(row["input"] is not None for row in public_rows)


def test_wrong_answer_returns_diff(client):
    from app.problems import get_problem

    starter = get_problem("sum-two", include_hidden=True)["starter"]
    wrong = starter.replace("a + b", "a - b")
    r = submit(client, wrong, "sum-two")
    assert r.status_code == 200
    body = r.json()
    assert body["verdict"] == "WA"
    first = body["results"][0]
    assert first["status"] == "WA"
    assert first["input"] and first["expected"] is not None and first["actual"] is not None
    assert first["expected"].strip() != first["actual"].strip()


def test_compile_error_returns_gcc_diagnostics(client):
    r = submit(client, helpers.COMPILE_ERROR, "sum-two")
    assert r.status_code == 200
    body = r.json()
    assert body["verdict"] == "CE"
    assert "error" in body["compiler_output"]
    assert body["results"] == []


def test_infinite_loop_times_out(client):
    payload = helpers.custom_body(
        helpers.INFINITE_LOOP,
        [{"input": "", "expected": "", "time_limit_ms": 100}],
    )
    r = client.post("/api/submissions", json=payload)
    assert r.status_code == 200
    body = r.json()
    assert body["verdict"] == "TLE", body
    assert body["results"][0]["status"] == "TLE"


def test_nonzero_exit_is_runtime_error(client):
    payload = helpers.custom_body(helpers.NONZERO_EXIT, [{"input": "", "expected": ""}])
    r = client.post("/api/submissions", json=payload)
    assert r.status_code == 200
    body = r.json()
    assert body["verdict"] == "RE", body
    assert body["results"][0]["exit_code"] == 7


def test_custom_null_expected_treated_as_empty_real_path(client):
    """Real-sandbox twin of the mocked coercion test: a custom test with no
    `expected` must judge as an empty-string comparison, not crash."""
    payload = helpers.custom_body(helpers.NO_OUTPUT, [{"input": ""}])
    r = client.post("/api/submissions", json=payload)
    assert r.status_code == 200
    body = r.json()
    assert body["verdict"] == "AC", body
    assert body["results"][0]["expected"] == ""


def test_compile_once_per_submission_real_containers(client, monkeypatch):
    """Stage 5 evidence, automated: one 3-test submission must invoke the
    Docker sandbox exactly 4 times — 1 compile container + 3 run containers —
    and compile and runs must share a single workspace directory."""
    import app.sandbox as sandbox

    calls = []
    real = sandbox._docker

    def spy(workdir, args, memory, cpus, timeout, stdin_data=None):
        calls.append((workdir, list(args)))
        return real(workdir, args, memory, cpus, timeout, stdin_data=stdin_data)

    monkeypatch.setattr(sandbox, "_docker", spy)
    payload = helpers.custom_body(helpers.SUM_TWO, [
        {"input": "1 2", "expected": "3"},
        {"input": "3 4", "expected": "7"},
        {"input": "10 20", "expected": "30"},
    ])
    r = client.post("/api/submissions", json=payload)
    assert r.status_code == 200
    assert r.json()["verdict"] == "AC", r.json()

    compile_calls = [c for c in calls if "g++" in c[1]]
    run_calls = [c for c in calls if "./prog" in c[1]]
    assert len(compile_calls) == 1, f"compile invoked {len(compile_calls)} times"
    assert len(run_calls) == 3, f"run invoked {len(run_calls)} times"
    assert len({c[0] for c in calls}) == 1  # one shared workspace dir


def test_compile_failure_never_runs_tests(client, monkeypatch):
    """A submission that fails to compile produces CE once and must not spawn
    any run containers (no per-test recompiles or runs)."""
    import app.sandbox as sandbox

    calls = []
    real = sandbox._docker

    def spy(workdir, args, memory, cpus, timeout, stdin_data=None):
        calls.append(list(args))
        return real(workdir, args, memory, cpus, timeout, stdin_data=stdin_data)

    monkeypatch.setattr(sandbox, "_docker", spy)
    payload = helpers.custom_body(helpers.COMPILE_ERROR, [
        {"input": "1", "expected": "1"},
        {"input": "2", "expected": "2"},
        {"input": "3", "expected": "3"},
    ])
    r = client.post("/api/submissions", json=payload)
    assert r.status_code == 200
    body = r.json()
    assert body["verdict"] == "CE"
    assert body["results"] == []
    assert len(calls) == 1, f"expected only the compile container, got {len(calls)} calls"

    from app.problems import get_problem

    starter = get_problem("sum-two", include_hidden=True)["starter"]
    wrong = starter.replace("a + b", "a - b")
    r = submit(client, wrong, "sum-two")
    assert r.status_code == 200
    body = r.json()
    assert body["verdict"] == "WA"
    first = body["results"][0]
    assert first["status"] == "WA"
    assert first["input"] and first["expected"] is not None and first["actual"] is not None
    assert first["expected"].strip() != first["actual"].strip()
