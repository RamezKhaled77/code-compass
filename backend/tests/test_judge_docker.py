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


def test_one_container_per_submission_real_containers(client, monkeypatch, tmp_path):
    """A 3-test submission reuses one container for compile and every run,
    reaps only between tests, and removes the container on request exit."""
    import app.sandbox as sandbox

    monkeypatch.setattr(sandbox, "COMPILE_CACHE_DIR", str(tmp_path))
    calls = []
    real = sandbox._docker

    def spy(args, timeout, stdin_data=None):
        calls.append(list(args))
        return real(args, timeout, stdin_data=stdin_data)

    monkeypatch.setattr(sandbox, "_docker", spy)
    payload = helpers.custom_body(helpers.SUM_TWO + "// one-container-cache-key\n", [
        {"input": "1 2", "expected": "3"},
        {"input": "3 4", "expected": "7"},
        {"input": "10 20", "expected": "30"},
    ])
    r = client.post("/api/submissions", json=payload)
    assert r.status_code == 200
    assert r.json()["verdict"] == "AC", r.json()

    start_calls = [c for c in calls if c[0] == "run"]
    exec_calls = [c for c in calls if c[0] == "exec"]
    compile_calls = [c for c in exec_calls if "g++" in c]
    run_calls = [c for c in exec_calls if "./prog" in c]
    reap_calls = [c for c in run_calls if "python3" in c]
    assert len(start_calls) == 1, f"container started {len(start_calls)} times"
    assert len(compile_calls) == 1, f"compile invoked {len(compile_calls)} times"
    assert len(run_calls) == 3, f"run invoked {len(run_calls)} times"
    assert len(reap_calls) == 2, "only the gaps between 3 tests need reaping"
    container_ids = {c[2] for c in exec_calls if c[1] == "-i"}
    assert len(container_ids) == 1
    assert calls[-1][:2] == ["rm", "-f"]
    assert calls[-1][2] in container_ids


def test_detached_process_is_reaped_before_next_test(client):
    """A detached child cannot survive into the next test and mutate /work."""
    code = r"""#include <iostream>
#include <fcntl.h>
#include <unistd.h>
int main() {
    int test;
    std::cin >> test;
    if (test == 1) {
        std::cout << test << std::endl;
        if (fork() == 0) {
            setsid();
            close(STDIN_FILENO);
            close(STDOUT_FILENO);
            close(STDERR_FILENO);
            sleep(1);
            int fd = open("/work/leftover", O_CREAT | O_WRONLY, 0644);
            if (fd >= 0) close(fd);
            _exit(0);
        }
    } else {
        usleep(1500000);
        std::cout << (access("/work/leftover", F_OK) == 0 ? "leftover" : "clean");
    }
}
"""
    payload = helpers.custom_body(code, [
        {"input": "1", "expected": "1", "time_limit_ms": 3000},
        {"input": "2", "expected": "clean"},
    ])
    r = client.post("/api/submissions", json=payload)
    assert r.status_code == 200
    assert r.json()["verdict"] == "AC", r.json()


def test_compile_cache_reuses_binary_and_diagnostics(client, monkeypatch, tmp_path):
    """The second identical request skips g++ without losing compiler output."""
    import app.sandbox as sandbox

    monkeypatch.setattr(sandbox, "COMPILE_CACHE_DIR", str(tmp_path))
    calls = []
    real = sandbox._docker

    def spy(args, timeout, stdin_data=None):
        calls.append(list(args))
        return real(args, timeout, stdin_data=stdin_data)

    monkeypatch.setattr(sandbox, "_docker", spy)
    code = (
        '#include <iostream>\n'
        '#warning "cached compile diagnostic"\n'
        'int main() { std::cout << "ok"; }\n'
    )
    payload = helpers.custom_body(code, [{"input": "", "expected": "ok"}])

    first = client.post("/api/submissions", json=payload)
    assert first.status_code == 200
    assert first.json()["verdict"] == "AC", first.json()
    assert "cached compile diagnostic" in first.json()["compiler_output"]
    assert len([c for c in calls if "g++" in c]) == 1

    calls.clear()
    second = client.post("/api/submissions", json=payload)
    assert second.status_code == 200
    assert second.json()["verdict"] == "AC", second.json()
    assert second.json()["compiler_output"] == first.json()["compiler_output"]
    assert not [c for c in calls if "g++" in c]
    assert calls[-1][:2] == ["rm", "-f"]


def test_compile_failure_never_runs_tests(client, monkeypatch):
    """CE performs no test executions and still removes the request container."""
    import app.sandbox as sandbox

    calls = []
    real = sandbox._docker

    def spy(args, timeout, stdin_data=None):
        calls.append(list(args))
        return real(args, timeout, stdin_data=stdin_data)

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
    assert len([c for c in calls if c[0] == "run"]) == 1
    assert len([c for c in calls if "g++" in c]) == 1
    assert not [c for c in calls if "./prog" in c]
    assert calls[-1][:2] == ["rm", "-f"]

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
