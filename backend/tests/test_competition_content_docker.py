"""Verify every competition starter compiles and every reference solution passes.

Marked `docker`, so these skip automatically when the daemon or the
cpjudge-runner image is unavailable.
"""
import pytest

from app.competition import _normalize
from app.competition_data import COMPETITION_QUESTIONS
from app.sandbox import Workspace, compile_cpp, run_binary

pytestmark = pytest.mark.docker


@pytest.mark.parametrize("question", COMPETITION_QUESTIONS, ids=lambda q: q["id"])
def test_starter_compiles(question):
    with Workspace(question["starter"]) as workspace:
        ok, output = compile_cpp(workspace)
    assert ok, f"{question['id']} starter does not compile:\n{output}"


@pytest.mark.parametrize("question", COMPETITION_QUESTIONS, ids=lambda q: q["id"])
def test_reference_solution_passes_all_tests(question):
    with Workspace(question["solution"]) as workspace:
        ok, output = compile_cpp(workspace)
        assert ok, f"{question['id']} solution does not compile:\n{output}"
        for test in question["tests"]:
            run = run_binary(
                workspace,
                test["input"],
                question["time_limit_ms"] / 1000.0,
                question["memory_mb"],
            )
            assert not run.timed_out, f"{question['id']} timed out on {test['input']!r}"
            assert run.exit_code == 0, f"{question['id']} exited {run.exit_code}: {run.stderr}"
            assert _normalize(run.stdout) == _normalize(test["expected"]), (
                f"{question['id']} wrong output for {test['input']!r}: "
                f"expected {test['expected']!r}, got {run.stdout!r}"
            )
