"""Competition rules: quiz gates, daily attempts, scoring, and leaderboard."""
import json
from datetime import date

import pytest

from app import auth, db
from app.competition import score_submission
from app.sandbox import RunResult


@pytest.fixture(autouse=True)
def clean_competition(client):
    client.cookies.clear()
    auth.login_rate_limiter.reset()
    with db.connection() as conn:
        for table in (
            "competition_attempt_submissions",
            "competition_attempts",
            "competition_quiz_sessions",
            "competition_progress",
        ):
            conn.execute(f"DELETE FROM {table}")
    yield
    client.cookies.clear()


def _register(client, username, password="Password123"):
    response = client.post(
        "/api/auth/register", json={"username": username, "password": password}
    )
    assert response.status_code == 201, response.text
    return response.json()["user"]


def _correct_answers():
    with db.connection() as conn:
        return {
            row["id"]: row["correct"]
            for row in conn.execute("SELECT id,correct FROM competition_quiz_questions")
        }


def _pass_quiz(client, level="easy"):
    start = client.post(f"/api/competition/quiz/{level}/start")
    assert start.status_code == 200, start.text
    session = start.json()
    correct = _correct_answers()
    answers = {question["id"]: correct[question["id"]] for question in session["questions"]}
    response = client.post(
        f"/api/competition/quiz/{level}/submit",
        json={"session_id": session["sessionId"], "answers": answers},
    )
    assert response.status_code == 200, response.text
    assert response.json()["passed"] is True
    return session


def _start_attempt(client, level="easy"):
    response = client.post(f"/api/competition/levels/{level}/attempt")
    assert response.status_code == 200, response.text
    return response.json()


def _question_tests(question_id):
    with db.connection() as conn:
        return [
            dict(row)
            for row in conn.execute(
                "SELECT input,expected,hidden FROM competition_tests WHERE question_id = ? ORDER BY id",
                (question_id,),
            ).fetchall()
        ]


def _patch_sandbox(monkeypatch, outputs, compile_ok=True):
    import app.competition as competition_module

    monkeypatch.setattr(
        competition_module, "compile_cpp", lambda ws: (compile_ok, "" if compile_ok else "boom")
    )

    def fake_run(_ws, input_data, _timeout, _memory):
        return RunResult(0, outputs.get(input_data, "wrong\n"), "", False, False)

    monkeypatch.setattr(competition_module, "run_binary", fake_run)


def _insert_attempt(user_id, question_id, attempt_date, points, outcome="solved", finished=True):
    with db.connection() as conn:
        conn.execute(
            "INSERT INTO competition_attempts "
            "(id,user_id,level,question_id,attempt_date,started_at,finished_at,outcome,points) "
            "VALUES (?,?,?,?,?,?,?,?,?)",
            (
                f"seed-{user_id}-{question_id}-{attempt_date}",
                user_id,
                question_id.split("-")[0],
                question_id,
                attempt_date,
                f"{attempt_date} 00:00:00",
                f"{attempt_date} 00:00:00" if finished else None,
                outcome,
                points,
            ),
        )


def test_anonymous_preview_and_auth_required_writes(client):
    overview = client.get("/api/competition/overview")
    assert overview.status_code == 200
    data = overview.json()
    assert data["authenticated"] is False
    assert data["stats"] is None
    assert len(data["levels"]) == 3
    assert data["daily"]["questionsPerLevel"] == 1

    assert client.post("/api/competition/quiz/easy/start").status_code == 401
    assert client.post("/api/competition/levels/easy/attempt").status_code == 401
    assert client.get("/api/competition/attempts/abc").status_code == 401
    assert client.get("/api/competition/leaderboard").status_code == 200


def test_quiz_start_returns_twenty_questions_without_answers(client):
    _register(client, "QuizContent")
    session = client.post("/api/competition/quiz/easy/start").json()
    assert session["size"] == 20
    assert session["durationSeconds"] == 300
    assert session["passScore"] == 14
    assert session["status"] == "active"
    for question in session["questions"]:
        assert set(question) == {"id", "prompt", "options"}
        assert len(question["options"]) == 4


def test_quiz_pass_unlocks_chain(client):
    _register(client, "ChainUser")
    _pass_quiz(client, "easy")
    levels = {item["level"]: item for item in client.get("/api/competition/overview").json()["levels"]}
    assert levels["easy"]["unlocked"] is True
    assert levels["medium"]["available"] is True
    assert levels["hard"]["available"] is False
    assert client.post("/api/competition/quiz/hard/start").status_code == 403
    assert client.post("/api/competition/quiz/medium/start").status_code == 200


def test_quiz_grading_is_server_side(client):
    _register(client, "GradingUser")
    session = client.post("/api/competition/quiz/easy/start").json()
    answers = {question["id"]: 0 for question in session["questions"]}
    response = client.post(
        "/api/competition/quiz/easy/submit",
        json={"session_id": session["sessionId"], "answers": answers},
    )
    correct = _correct_answers()
    expected = sum(1 for question_id in answers if correct[question_id] == 0)
    assert response.json()["score"] == expected
    assert response.json()["passed"] == (expected >= 14)


def test_failed_quiz_cannot_be_retaken_same_day(client):
    _register(client, "RetryUser")
    session = client.post("/api/competition/quiz/easy/start").json()
    correct = _correct_answers()
    answers = {
        question["id"]: (correct[question["id"]] + 1) % 4 for question in session["questions"]
    }
    response = client.post(
        "/api/competition/quiz/easy/submit",
        json={"session_id": session["sessionId"], "answers": answers},
    )
    assert response.json()["score"] == 0
    assert response.json()["passed"] is False

    again = client.post("/api/competition/quiz/easy/start").json()
    assert again["sessionId"] == session["sessionId"]
    assert again["status"] == "failed"
    assert again["score"] == 0
    assert len(again["results"]) == 20


def test_attempt_requires_unlocked_level(client):
    _register(client, "LockedUser")
    assert client.post("/api/competition/levels/easy/attempt").status_code == 403


def test_daily_attempt_resumes_and_hides_solution(client):
    _register(client, "DailyUser")
    _pass_quiz(client)
    attempt = _start_attempt(client)
    again = _start_attempt(client)
    assert again["id"] == attempt["id"]
    assert attempt["state"] == "active"
    assert "solution" not in attempt["question"]
    assert "explanation" not in attempt["question"]
    assert len(attempt["question"]["examples"]) == 2
    assert attempt["question"]["testsTotal"] == 4


def test_next_question_skips_attempted_ones(client):
    _register(client, "SequenceUser")
    _pass_quiz(client)
    first = _start_attempt(client)
    assert first["questionId"] == "easy-01"
    client.post(f"/api/competition/attempts/{first['id']}/reveal")
    with db.connection() as conn:
        conn.execute(
            "UPDATE competition_attempts SET attempt_date = '2000-01-01' WHERE id = ?",
            (first["id"],),
        )
    second = _start_attempt(client)
    assert second["questionId"] == "easy-02"


def test_full_solve_scores_and_reveals_solution(client, monkeypatch):
    _register(client, "SolverUser")
    _pass_quiz(client)
    attempt = _start_attempt(client)
    tests = _question_tests(attempt["questionId"])
    _patch_sandbox(monkeypatch, {test["input"]: test["expected"] for test in tests})

    response = client.post(
        f"/api/competition/attempts/{attempt['id']}/submit", json={"code": "int main(){}"}
    )
    assert response.status_code == 200, response.text
    data = response.json()
    assert data["ended"] is True
    assert data["state"] == "solved"
    assert data["latest"]["verdict"] == "AC"
    assert data["latest"]["testsPassed"] == 4
    assert data["awarded"] > 0
    assert data["question"]["solution"]
    assert data["question"]["explanation"]


def test_partial_credit_then_full_solve(client, monkeypatch):
    _register(client, "PartialUser")
    _pass_quiz(client)
    attempt = _start_attempt(client)
    tests = _question_tests(attempt["questionId"])
    outputs = {test["input"]: test["expected"] for test in tests}
    outputs[tests[0]["input"]] = "definitely wrong\n"
    _patch_sandbox(monkeypatch, outputs)

    partial = client.post(
        f"/api/competition/attempts/{attempt['id']}/submit", json={"code": "int main(){}"}
    ).json()
    assert partial["ended"] is False
    assert partial["latest"]["testsPassed"] == 3
    assert partial["awarded"] > 0

    outputs[tests[0]["input"]] = tests[0]["expected"]
    solved = client.post(
        f"/api/competition/attempts/{attempt['id']}/submit", json={"code": "int main(){}"}
    ).json()
    assert solved["state"] == "solved"
    assert solved["points"] >= partial["points"]


def test_compile_error_is_free_and_keeps_attempt_active(client, monkeypatch):
    _register(client, "CompileUser")
    _pass_quiz(client)
    attempt = _start_attempt(client)
    _patch_sandbox(monkeypatch, {}, compile_ok=False)
    data = client.post(
        f"/api/competition/attempts/{attempt['id']}/submit", json={"code": "not c++"}
    ).json()
    assert data["latest"]["verdict"] == "CE"
    assert data["awarded"] == 0
    assert data["state"] == "active"
    assert data["submissions"] == 1
    assert data["failedSubmissions"] == 0


def test_reveal_ends_attempt_and_later_submits_do_not_grade(client):
    _register(client, "RevealUser")
    _pass_quiz(client)
    attempt = _start_attempt(client)
    revealed = client.post(f"/api/competition/attempts/{attempt['id']}/reveal").json()
    assert revealed["state"] == "revealed"
    assert revealed["question"]["solution"]

    again = client.post(
        f"/api/competition/attempts/{attempt['id']}/submit", json={"code": "int main(){}"}
    ).json()
    assert again["ended"] is True
    assert again["submissions"] == 0


def test_unfinished_attempt_expires_after_midnight(client):
    _register(client, "ExpiryUser")
    _pass_quiz(client)
    attempt = _start_attempt(client)
    with db.connection() as conn:
        conn.execute(
            "UPDATE competition_attempts SET attempt_date = '2000-01-01' WHERE id = ?",
            (attempt["id"],),
        )
    data = client.get(f"/api/competition/attempts/{attempt['id']}").json()
    assert data["state"] == "expired"
    assert data["question"]["solution"]


def test_leaderboard_all_time_weekly_and_me(client):
    alpha = _register(client, "AlphaUser")
    beta = _register(client, "BetaUser")
    today = date.today().isoformat()
    _insert_attempt(alpha["id"], "easy-01", today, 300)
    _insert_attempt(beta["id"], "easy-01", today, 200)
    _insert_attempt(beta["id"], "easy-02", "2000-01-01", 500)

    all_time = client.get("/api/competition/leaderboard?scope=all").json()
    assert all_time["totalCompetitors"] == 2
    assert [entry["username"] for entry in all_time["entries"]] == ["BetaUser", "AlphaUser"]
    assert all_time["entries"][0]["points"] == 700
    assert all_time["me"]["username"] == "BetaUser"
    assert all_time["me"]["rank"] == 1

    weekly = client.get("/api/competition/leaderboard?scope=week").json()
    assert [entry["username"] for entry in weekly["entries"]] == ["AlphaUser", "BetaUser"]
    assert weekly["me"]["rank"] == 2
    assert weekly["weekStart"]


def test_overview_stats_reflect_points_and_rank(client):
    user = _register(client, "StatsUser")
    _insert_attempt(user["id"], "easy-01", date.today().isoformat(), 250)
    stats = client.get("/api/competition/overview").json()["stats"]
    assert stats["totalPoints"] == 250
    assert stats["solved"] == 1
    assert stats["rank"] == 1


def test_full_solve_always_beats_partial():
    best_partial = score_submission(300, 3, 4, 0, 0)
    worst_full = score_submission(300, 4, 4, 10_000_000, 25)
    assert worst_full > best_partial
    assert score_submission(300, 4, 4, 0, 0) > score_submission(300, 4, 4, 600_000, 0)
    assert score_submission(300, 4, 4, 0, 0) > score_submission(300, 4, 4, 0, 5)
    assert score_submission(100, 0, 4, 0, 0) == 0
