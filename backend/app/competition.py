"""Competition: level gates, qualification quizzes, daily questions, and scoring.

All question content, hidden tests, reference solutions, and quiz answers live on
the server; the client only ever sees solutions once an attempt has ended.
"""
from __future__ import annotations

import asyncio
import json
import os
import random
import secrets
import sqlite3
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException

from .competition_data import COMPETITION_QUESTIONS
from .competition_quiz_data import QUIZ_BANK
from .db import connection
from .sandbox import Workspace, compile_cpp, run_binary

LEVELS = ("easy", "medium", "hard")
LEVEL_LABELS = {"easy": "Easy", "medium": "Medium", "hard": "Hard"}
LEVEL_BASE_POINTS = {"easy": 100, "medium": 200, "hard": 300}
QUIZ_SIZE = 20
QUIZ_DURATION_SECONDS = int(os.environ.get("CPJUDGE_QUIZ_SECONDS", "300"))
QUIZ_PASS_SCORE = int(os.environ.get("CPJUDGE_QUIZ_PASS", "14"))
# A small grace window lets the client's auto-submit at 00:00 still count.
QUIZ_GRACE_SECONDS = 10
SPEED_TARGET_SECONDS = 600
MAX_CODE_BYTES = 100_000
MAX_SUBMISSIONS_PER_ATTEMPT = 30
LEADERBOARD_SIZE = 50


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _fmt(value: datetime) -> str:
    return value.astimezone(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")


def _parse(value: str) -> datetime:
    parsed = datetime.fromisoformat(value)
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed.astimezone(timezone.utc)


def _iso(value: str | None) -> str | None:
    return _parse(value).isoformat().replace("+00:00", "Z") if value else None


def _today() -> str:
    return _now().date().isoformat()


def _next_reset() -> datetime:
    return (_now() + timedelta(days=1)).replace(hour=0, minute=0, second=0, microsecond=0)


def _week_start() -> str:
    today = _now().date()
    return (today - timedelta(days=today.weekday())).isoformat()


def _normalize(text: str) -> str:
    """Same output comparison as the judge: rstrip lines, drop trailing blanks."""
    lines = [ln.rstrip() for ln in text.replace("\r\n", "\n").split("\n")]
    while lines and lines[-1] == "":
        lines.pop()
    return "\n".join(lines)


def init_db() -> None:
    with connection() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS competition_questions (
                id TEXT PRIMARY KEY,
                level TEXT NOT NULL,
                position INTEGER NOT NULL,
                title TEXT NOT NULL,
                kind TEXT NOT NULL,
                statement TEXT NOT NULL,
                starter TEXT NOT NULL,
                solution TEXT NOT NULL,
                explanation TEXT NOT NULL,
                time_limit_ms INTEGER NOT NULL,
                memory_mb INTEGER NOT NULL,
                base_points INTEGER NOT NULL,
                UNIQUE(level, position)
            );
            CREATE TABLE IF NOT EXISTS competition_tests (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                question_id TEXT NOT NULL REFERENCES competition_questions(id) ON DELETE CASCADE,
                input TEXT NOT NULL,
                expected TEXT NOT NULL,
                hidden INTEGER NOT NULL DEFAULT 0
            );
            CREATE TABLE IF NOT EXISTS competition_quiz_questions (
                id TEXT PRIMARY KEY,
                level TEXT NOT NULL,
                position INTEGER NOT NULL,
                prompt TEXT NOT NULL,
                options TEXT NOT NULL,
                correct INTEGER NOT NULL,
                explanation TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS competition_progress (
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                level TEXT NOT NULL,
                quiz_passed_at TEXT,
                PRIMARY KEY(user_id, level)
            );
            CREATE TABLE IF NOT EXISTS competition_quiz_sessions (
                id TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                level TEXT NOT NULL,
                question_ids TEXT NOT NULL,
                started_at TEXT NOT NULL,
                expires_at TEXT NOT NULL,
                submitted_at TEXT,
                score INTEGER,
                passed INTEGER,
                answers TEXT,
                attempt_date TEXT NOT NULL,
                UNIQUE(user_id, level, attempt_date)
            );
            CREATE TABLE IF NOT EXISTS competition_attempts (
                id TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                level TEXT NOT NULL,
                question_id TEXT NOT NULL REFERENCES competition_questions(id),
                attempt_date TEXT NOT NULL,
                started_at TEXT NOT NULL,
                finished_at TEXT,
                outcome TEXT,
                submissions INTEGER NOT NULL DEFAULT 0,
                failed_submissions INTEGER NOT NULL DEFAULT 0,
                tests_passed INTEGER NOT NULL DEFAULT 0,
                tests_total INTEGER NOT NULL DEFAULT 0,
                points INTEGER NOT NULL DEFAULT 0,
                elapsed_ms INTEGER NOT NULL DEFAULT 0,
                UNIQUE(user_id, level, attempt_date)
            );
            CREATE TABLE IF NOT EXISTS competition_attempt_submissions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                attempt_id TEXT NOT NULL REFERENCES competition_attempts(id) ON DELETE CASCADE,
                code TEXT NOT NULL,
                verdict TEXT NOT NULL,
                compiler_output TEXT NOT NULL DEFAULT '',
                results TEXT NOT NULL,
                tests_passed INTEGER NOT NULL,
                tests_total INTEGER NOT NULL,
                points INTEGER NOT NULL,
                created_at TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_competition_attempts_user
                ON competition_attempts(user_id, level, attempt_date);
            CREATE INDEX IF NOT EXISTS idx_competition_attempts_date
                ON competition_attempts(attempt_date);
            CREATE INDEX IF NOT EXISTS idx_competition_submissions_attempt
                ON competition_attempt_submissions(attempt_id);
            """
        )
        for question in COMPETITION_QUESTIONS:
            # Upsert rather than REPLACE so re-seeding never deletes attempts
            # that reference this question.
            conn.execute(
                """
                INSERT INTO competition_questions
                    (id,level,position,title,kind,statement,starter,solution,explanation,
                     time_limit_ms,memory_mb,base_points)
                VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
                ON CONFLICT(id) DO UPDATE SET
                    level=excluded.level, position=excluded.position, title=excluded.title,
                    kind=excluded.kind, statement=excluded.statement, starter=excluded.starter,
                    solution=excluded.solution, explanation=excluded.explanation,
                    time_limit_ms=excluded.time_limit_ms, memory_mb=excluded.memory_mb,
                    base_points=excluded.base_points
                """,
                (
                    question["id"], question["level"], question["position"], question["title"],
                    question["kind"], question["statement"], question["starter"],
                    question["solution"], question["explanation"], question["time_limit_ms"],
                    question["memory_mb"], LEVEL_BASE_POINTS[question["level"]],
                ),
            )
            conn.execute("DELETE FROM competition_tests WHERE question_id = ?", (question["id"],))
            for test in question["tests"]:
                conn.execute(
                    "INSERT INTO competition_tests (question_id,input,expected,hidden) VALUES (?,?,?,?)",
                    (question["id"], test["input"], test["expected"], int(test["hidden"])),
                )
        for level, questions in QUIZ_BANK.items():
            for position, question in enumerate(questions, start=1):
                conn.execute(
                    """
                    INSERT INTO competition_quiz_questions
                        (id,level,position,prompt,options,correct,explanation)
                    VALUES (?,?,?,?,?,?,?)
                    ON CONFLICT(id) DO UPDATE SET
                        level=excluded.level, position=excluded.position, prompt=excluded.prompt,
                        options=excluded.options, correct=excluded.correct,
                        explanation=excluded.explanation
                    """,
                    (
                        question["id"], level, position, question["prompt"],
                        json.dumps(question["options"]), question["correct"], question["explanation"],
                    ),
                )


def _finalize_all(conn) -> None:
    """Close yesterday's attempts and stale quiz sessions before reading state."""
    now = _now()
    conn.execute(
        "UPDATE competition_attempts SET finished_at=?, outcome='expired' "
        "WHERE finished_at IS NULL AND attempt_date < ?",
        (_fmt(now), _today()),
    )
    conn.execute(
        "UPDATE competition_quiz_sessions SET submitted_at=?, score=0, passed=0 "
        "WHERE submitted_at IS NULL AND expires_at < ?",
        (_fmt(now), _fmt(now - timedelta(seconds=QUIZ_GRACE_SECONDS))),
    )


def _level_or_404(level: str) -> str:
    if level not in LEVELS:
        raise HTTPException(404, "Unknown competition level.")
    return level


def _unlocked(conn, user_id: int, level: str) -> bool:
    row = conn.execute(
        "SELECT quiz_passed_at FROM competition_progress WHERE user_id = ? AND level = ?",
        (user_id, level),
    ).fetchone()
    return bool(row and row["quiz_passed_at"])


def _available(conn, user_id: int, level: str) -> bool:
    index = LEVELS.index(level)
    return index == 0 or _unlocked(conn, user_id, LEVELS[index - 1])


def _next_question(conn, user_id: int, level: str):
    return conn.execute(
        """
        SELECT q.* FROM competition_questions q
        WHERE q.level = ? AND NOT EXISTS (
            SELECT 1 FROM competition_attempts a
            WHERE a.question_id = q.id AND a.user_id = ?
        )
        ORDER BY q.position ASC LIMIT 1
        """,
        (level, user_id),
    ).fetchone()


def _question_public(conn, question, include_solution: bool = False) -> dict:
    tests = conn.execute(
        "SELECT input,expected,hidden FROM competition_tests WHERE question_id = ? ORDER BY id",
        (question["id"],),
    ).fetchall()
    data = {
        "id": question["id"],
        "level": question["level"],
        "position": question["position"],
        "title": question["title"],
        "kind": question["kind"],
        "statement": question["statement"],
        "starter": question["starter"],
        "timeLimitMs": question["time_limit_ms"],
        "memoryMb": question["memory_mb"],
        "basePoints": question["base_points"],
        "testsTotal": len(tests),
        "examples": [
            {"input": test["input"], "expected": test["expected"]}
            for test in tests
            if not test["hidden"]
        ],
    }
    if include_solution:
        data["solution"] = question["solution"]
        data["explanation"] = question["explanation"]
    return data


def _get_attempt(conn, user_id: int, attempt_id: str):
    return conn.execute(
        "SELECT * FROM competition_attempts WHERE id = ? AND user_id = ?",
        (attempt_id, user_id),
    ).fetchone()


def _attempt_payload(conn, attempt) -> dict:
    question = conn.execute(
        "SELECT * FROM competition_questions WHERE id = ?", (attempt["question_id"],)
    ).fetchone()
    finished = attempt["finished_at"] is not None
    submissions = conn.execute(
        "SELECT id,verdict,compiler_output,results,tests_passed,tests_total,points,created_at "
        "FROM competition_attempt_submissions WHERE attempt_id = ? ORDER BY id",
        (attempt["id"],),
    ).fetchall()
    latest = submissions[-1] if submissions else None
    return {
        "id": attempt["id"],
        "level": attempt["level"],
        "questionId": attempt["question_id"],
        "date": attempt["attempt_date"],
        "state": attempt["outcome"] or "active",
        "startedAt": _iso(attempt["started_at"]),
        "finishedAt": _iso(attempt["finished_at"]),
        "submissions": attempt["submissions"],
        "failedSubmissions": attempt["failed_submissions"],
        "testsPassed": attempt["tests_passed"],
        "testsTotal": attempt["tests_total"],
        "points": attempt["points"],
        "elapsedMs": attempt["elapsed_ms"],
        "remainingSubmissions": max(0, MAX_SUBMISSIONS_PER_ATTEMPT - attempt["submissions"]),
        "question": _question_public(conn, question, include_solution=finished),
        "history": [
            {
                "id": row["id"],
                "verdict": row["verdict"],
                "testsPassed": row["tests_passed"],
                "testsTotal": row["tests_total"],
                "points": row["points"],
                "createdAt": _iso(row["created_at"]),
            }
            for row in submissions
        ],
        "latest": (
            {
                "verdict": latest["verdict"],
                "compilerOutput": latest["compiler_output"],
                "results": json.loads(latest["results"]),
                "testsPassed": latest["tests_passed"],
                "testsTotal": latest["tests_total"],
                "points": latest["points"],
            }
            if latest is not None
            else None
        ),
    }


def start_attempt(user_id: int, level: str) -> dict:
    _level_or_404(level)
    with connection() as conn:
        _finalize_all(conn)
        if not _unlocked(conn, user_id, level):
            raise HTTPException(
                403, f"Pass the {LEVEL_LABELS[level]} qualification quiz to unlock this level."
            )
        existing = conn.execute(
            "SELECT * FROM competition_attempts WHERE user_id = ? AND level = ? AND attempt_date = ?",
            (user_id, level, _today()),
        ).fetchone()
        if existing is not None:
            return _attempt_payload(conn, existing)

        question = _next_question(conn, user_id, level)
        if question is None:
            raise HTTPException(409, f"You have answered every {LEVEL_LABELS[level]} question.")
        tests_total = conn.execute(
            "SELECT COUNT(*) AS count FROM competition_tests WHERE question_id = ?", (question["id"],)
        ).fetchone()["count"]
        attempt_id = secrets.token_hex(16)
        try:
            conn.execute(
                "INSERT INTO competition_attempts "
                "(id,user_id,level,question_id,attempt_date,started_at,tests_total) "
                "VALUES (?,?,?,?,?,?,?)",
                (attempt_id, user_id, level, question["id"], _today(), _fmt(_now()), tests_total),
            )
        except sqlite3.IntegrityError:
            # A concurrent start consumed today's slot; resume that attempt.
            existing = conn.execute(
                "SELECT * FROM competition_attempts WHERE user_id = ? AND level = ? AND attempt_date = ?",
                (user_id, level, _today()),
            ).fetchone()
            return _attempt_payload(conn, existing)
        attempt = _get_attempt(conn, user_id, attempt_id)
        return _attempt_payload(conn, attempt)


def get_attempt(user_id: int, attempt_id: str) -> dict:
    with connection() as conn:
        _finalize_all(conn)
        attempt = _get_attempt(conn, user_id, attempt_id)
        if attempt is None:
            raise HTTPException(404, "Unknown competition attempt.")
        return _attempt_payload(conn, attempt)


def reveal_attempt(user_id: int, attempt_id: str) -> dict:
    with connection() as conn:
        _finalize_all(conn)
        attempt = _get_attempt(conn, user_id, attempt_id)
        if attempt is None:
            raise HTTPException(404, "Unknown competition attempt.")
        if attempt["finished_at"] is None:
            conn.execute(
                "UPDATE competition_attempts SET finished_at = ?, outcome = 'revealed' WHERE id = ?",
                (_fmt(_now()), attempt_id),
            )
        attempt = _get_attempt(conn, user_id, attempt_id)
        payload = _attempt_payload(conn, attempt)
        payload["ended"] = True
        return payload


def _speed_factor(elapsed_ms: int) -> float:
    seconds = max(0, elapsed_ms) / 1000
    return 1 + 0.5 * max(0.0, 1 - seconds / SPEED_TARGET_SECONDS)


def _retry_factor(failed_before: int) -> float:
    return max(0.5, 1 - 0.2 * failed_before)


def score_submission(
    base_points: int, passed: int, total: int, elapsed_ms: int, failed_before: int
) -> int:
    """Full solves always outscore partial ones on the same question.

    Partial credit is half-weight; a full solve has a 0.75x base floor so a slow,
    retry-heavy full solve still beats the best possible partial score.
    """
    if total <= 0:
        return 0
    speed = _speed_factor(elapsed_ms)
    retry = _retry_factor(failed_before)
    if passed == total:
        return round(max(base_points * speed * retry, base_points * 0.75))
    accuracy = passed / total
    return round(base_points * accuracy * speed * retry * 0.5)


async def _run_tests(code: str, question, tests: list[dict]) -> tuple[str, str, list[dict]]:
    with Workspace(code) as workspace:
        ok, compiler_output = await asyncio.to_thread(compile_cpp, workspace)
        if not ok:
            return "CE", compiler_output, []
        results: list[dict] = []
        verdict = "AC"
        for index, test in enumerate(tests):
            run = await asyncio.to_thread(
                run_binary,
                workspace,
                test["input"],
                question["time_limit_ms"] / 1000.0,
                question["memory_mb"],
            )
            if run.timed_out:
                status = "TLE"
            elif run.exit_code != 0:
                status = "RE"
            elif not run.output_truncated and _normalize(run.stdout) == _normalize(test["expected"]):
                status = "AC"
            else:
                status = "WA"
            if status != "AC" and verdict == "AC":
                verdict = status
            results.append(
                {
                    "index": index,
                    "status": status,
                    "hidden": bool(test["hidden"]),
                    "input": test["input"],
                    "expected": test["expected"],
                    "actual": run.stdout,
                    "stderr": run.stderr[-2000:],
                    "exit_code": run.exit_code,
                    "output_truncated": run.output_truncated,
                }
            )
        return verdict, compiler_output, results


async def submit_attempt(user_id: int, attempt_id: str, code: str) -> dict:
    with connection() as conn:
        _finalize_all(conn)
        attempt = _get_attempt(conn, user_id, attempt_id)
        if attempt is None:
            raise HTTPException(404, "Unknown competition attempt.")
        if attempt["finished_at"] is not None:
            payload = _attempt_payload(conn, attempt)
            payload["ended"] = True
            return payload
        if attempt["submissions"] >= MAX_SUBMISSIONS_PER_ATTEMPT:
            raise HTTPException(
                400, "Submission limit reached for this question. Reveal the solution to finish."
            )
        question = conn.execute(
            "SELECT * FROM competition_questions WHERE id = ?", (attempt["question_id"],)
        ).fetchone()
        tests = [
            dict(row)
            for row in conn.execute(
                "SELECT input,expected,hidden FROM competition_tests WHERE question_id = ? ORDER BY id",
                (question["id"],),
            ).fetchall()
        ]
        failed_before = attempt["failed_submissions"]
        started_at = attempt["started_at"]

    verdict, compiler_output, results = await _run_tests(code, question, tests)
    total = len(tests)
    passed = sum(1 for result in results if result["status"] == "AC")
    solved = total > 0 and passed == total
    elapsed_ms = int((_now() - _parse(started_at)).total_seconds() * 1000)
    points = (
        0
        if verdict == "CE"
        else score_submission(question["base_points"], passed, total, elapsed_ms, failed_before)
    )

    with connection() as conn:
        attempt = _get_attempt(conn, user_id, attempt_id)
        if attempt is None:
            raise HTTPException(404, "Unknown competition attempt.")
        if attempt["finished_at"] is not None:
            payload = _attempt_payload(conn, attempt)
            payload["ended"] = True
            return payload
        now = _now()
        conn.execute(
            "INSERT INTO competition_attempt_submissions "
            "(attempt_id,code,verdict,compiler_output,results,tests_passed,tests_total,points,created_at) "
            "VALUES (?,?,?,?,?,?,?,?,?)",
            (
                attempt_id, code, verdict, compiler_output, json.dumps(results),
                passed, total, points, _fmt(now),
            ),
        )
        # Compile errors are free: only executed, non-AC runs cost the retry bonus.
        failed_increment = 0 if verdict in {"CE", "AC"} else 1
        best_points = max(attempt["points"], points)
        best_elapsed = elapsed_ms if points > attempt["points"] else attempt["elapsed_ms"]
        conn.execute(
            """
            UPDATE competition_attempts
            SET submissions = submissions + 1,
                failed_submissions = failed_submissions + ?,
                tests_passed = ?, tests_total = ?, points = ?, elapsed_ms = ?,
                finished_at = COALESCE(?, finished_at),
                outcome = COALESCE(?, outcome)
            WHERE id = ?
            """,
            (
                failed_increment, passed, total, best_points, best_elapsed,
                _fmt(now) if solved else None, "solved" if solved else None, attempt_id,
            ),
        )
        attempt = _get_attempt(conn, user_id, attempt_id)
        payload = _attempt_payload(conn, attempt)
        payload["ended"] = solved
        payload["awarded"] = points
        return payload


def _quiz_status(session) -> str:
    if session["submitted_at"] is None:
        return "active"
    return "passed" if session["passed"] else "failed"


def _quiz_payload(conn, session) -> dict:
    ids = json.loads(session["question_ids"])
    placeholders = ",".join("?" * len(ids))
    rows = {
        row["id"]: row
        for row in conn.execute(
            f"SELECT * FROM competition_quiz_questions WHERE id IN ({placeholders})", ids
        ).fetchall()
    }
    ordered = [rows[question_id] for question_id in ids if question_id in rows]
    submitted = session["submitted_at"] is not None
    answers = json.loads(session["answers"]) if session["answers"] else {}
    payload = {
        "sessionId": session["id"],
        "level": session["level"],
        "status": _quiz_status(session),
        "size": len(ordered),
        "passScore": QUIZ_PASS_SCORE,
        "durationSeconds": QUIZ_DURATION_SECONDS,
        "startedAt": _iso(session["started_at"]),
        "expiresAt": _iso(session["expires_at"]),
        "submittedAt": _iso(session["submitted_at"]),
        "score": session["score"],
        "passed": bool(session["passed"]),
        "questions": [
            {"id": row["id"], "prompt": row["prompt"], "options": json.loads(row["options"])}
            for row in ordered
        ],
    }
    if submitted:
        payload["results"] = [
            {
                "questionId": row["id"],
                "correct": row["correct"],
                "chosen": answers.get(row["id"]),
                "explanation": row["explanation"],
            }
            for row in ordered
        ]
    return payload


def start_quiz(user_id: int, level: str) -> dict:
    _level_or_404(level)
    with connection() as conn:
        _finalize_all(conn)
        if not _available(conn, user_id, level):
            previous = LEVELS[LEVELS.index(level) - 1]
            raise HTTPException(
                403, f"Pass the {LEVEL_LABELS[previous]} quiz to unlock this qualification."
            )
        if _unlocked(conn, user_id, level):
            raise HTTPException(409, f"You already qualified for {LEVEL_LABELS[level]}.")
        session = conn.execute(
            "SELECT * FROM competition_quiz_sessions WHERE user_id = ? AND level = ? AND attempt_date = ?",
            (user_id, level, _today()),
        ).fetchone()
        if session is None:
            ids = [question["id"] for question in QUIZ_BANK[level]]
            random.shuffle(ids)
            session_id = secrets.token_hex(16)
            now = _now()
            conn.execute(
                "INSERT INTO competition_quiz_sessions "
                "(id,user_id,level,question_ids,started_at,expires_at,attempt_date) "
                "VALUES (?,?,?,?,?,?,?)",
                (
                    session_id, user_id, level, json.dumps(ids), _fmt(now),
                    _fmt(now + timedelta(seconds=QUIZ_DURATION_SECONDS)), _today(),
                ),
            )
            session = conn.execute(
                "SELECT * FROM competition_quiz_sessions WHERE id = ?", (session_id,)
            ).fetchone()
        return _quiz_payload(conn, session)


def submit_quiz(user_id: int, level: str, session_id: str, answers: dict[str, int]) -> dict:
    _level_or_404(level)
    if any(
        isinstance(choice, bool) or not isinstance(choice, int) or not 0 <= choice <= 3
        for choice in answers.values()
    ):
        raise HTTPException(400, "Each answer must be an option index between 0 and 3.")
    with connection() as conn:
        _finalize_all(conn)
        session = conn.execute(
            "SELECT * FROM competition_quiz_sessions WHERE id = ? AND user_id = ? AND level = ?",
            (session_id, user_id, level),
        ).fetchone()
        if session is None:
            raise HTTPException(404, "Unknown quiz session.")
        if session["submitted_at"] is None:
            ids = json.loads(session["question_ids"])
            placeholders = ",".join("?" * len(ids))
            correct = {
                row["id"]: row["correct"]
                for row in conn.execute(
                    f"SELECT id,correct FROM competition_quiz_questions WHERE id IN ({placeholders})",
                    ids,
                ).fetchall()
            }
            score = sum(1 for question_id in ids if answers.get(question_id) == correct.get(question_id))
            passed = score >= QUIZ_PASS_SCORE
            now = _now()
            conn.execute(
                "UPDATE competition_quiz_sessions SET submitted_at = ?, score = ?, passed = ?, answers = ? "
                "WHERE id = ?",
                (_fmt(now), score, int(passed), json.dumps(answers), session_id),
            )
            if passed:
                conn.execute(
                    "INSERT INTO competition_progress (user_id,level,quiz_passed_at) VALUES (?,?,?) "
                    "ON CONFLICT(user_id,level) DO UPDATE SET quiz_passed_at = excluded.quiz_passed_at",
                    (user_id, level, _fmt(now)),
                )
            session = conn.execute(
                "SELECT * FROM competition_quiz_sessions WHERE id = ?", (session_id,)
            ).fetchone()
        return _quiz_payload(conn, session)


def _level_summary(conn, user_id: int | None, level: str) -> dict:
    total = conn.execute(
        "SELECT COUNT(*) AS count FROM competition_questions WHERE level = ?", (level,)
    ).fetchone()["count"]
    unlocked = _unlocked(conn, user_id, level) if user_id else False
    available = _available(conn, user_id, level) if user_id else level == "easy"
    attempted = solved = 0
    today_attempt = None
    quiz_today = None
    next_question = None
    if user_id:
        attempted = conn.execute(
            "SELECT COUNT(*) AS count FROM competition_attempts WHERE user_id = ? AND level = ?",
            (user_id, level),
        ).fetchone()["count"]
        solved = conn.execute(
            "SELECT COUNT(*) AS count FROM competition_attempts "
            "WHERE user_id = ? AND level = ? AND outcome = 'solved'",
            (user_id, level),
        ).fetchone()["count"]
        row = conn.execute(
            "SELECT * FROM competition_attempts WHERE user_id = ? AND level = ? AND attempt_date = ?",
            (user_id, level, _today()),
        ).fetchone()
        if row is not None:
            today_attempt = _attempt_payload(conn, row)
        session = conn.execute(
            "SELECT * FROM competition_quiz_sessions WHERE user_id = ? AND level = ? AND attempt_date = ?",
            (user_id, level, _today()),
        ).fetchone()
        if session is not None:
            quiz_today = {
                "sessionId": session["id"],
                "status": _quiz_status(session),
                "score": session["score"],
                "passed": bool(session["passed"]),
            }
        next_question = _next_question(conn, user_id, level)
    can_start = bool(user_id and unlocked and today_attempt is None and next_question is not None)
    return {
        "level": level,
        "label": LEVEL_LABELS[level],
        "basePoints": LEVEL_BASE_POINTS[level],
        "unlocked": unlocked,
        "available": available,
        "totalQuestions": total,
        "attempted": attempted,
        "solved": solved,
        "complete": total > 0 and attempted >= total,
        "todayAttempt": today_attempt,
        "nextQuestion": (
            {
                "id": next_question["id"],
                "title": next_question["title"],
                "position": next_question["position"],
            }
            if next_question is not None
            else None
        ),
        "canStart": can_start,
        "quiz": {
            "passed": unlocked,
            "available": available,
            "canStart": available and not unlocked,
            "today": quiz_today,
        },
    }


def level_detail(user_id: int | None, level: str) -> dict:
    _level_or_404(level)
    with connection() as conn:
        _finalize_all(conn)
        summary = _level_summary(conn, user_id, level)
        rows = conn.execute(
            """
            SELECT q.id,q.position,q.title,q.kind,q.statement,q.starter,q.solution,q.explanation,
                   a.outcome,a.points,a.attempt_date,a.finished_at
            FROM competition_questions q
            LEFT JOIN competition_attempts a ON a.question_id = q.id AND a.user_id = ?
            WHERE q.level = ? ORDER BY q.position
            """,
            (user_id or 0, level),
        ).fetchall()
        questions = []
        for row in rows:
            if row["outcome"] == "solved":
                status = "solved"
            elif row["outcome"] is not None:
                status = "attempted"
            elif row["attempt_date"] is not None:
                status = "active"
            else:
                status = "upcoming"
            item = {
                "id": row["id"],
                "position": row["position"],
                "title": row["title"],
                "kind": row["kind"],
                "status": status,
                "points": row["points"] or 0,
                "date": row["attempt_date"],
            }
            if row["finished_at"] is not None:
                item["review"] = {
                    "statement": row["statement"],
                    "starter": row["starter"],
                    "solution": row["solution"],
                    "explanation": row["explanation"],
                }
            questions.append(item)
        return {**summary, "questions": questions}


def overview(user_id: int | None) -> dict:
    with connection() as conn:
        _finalize_all(conn)
        rows = _leaderboard_rows(conn, "all")
        me = next((row for row in rows if row["user_id"] == user_id), None) if user_id else None
        return {
            "authenticated": user_id is not None,
            "daily": {
                "date": _today(),
                "resetsAt": _next_reset().isoformat().replace("+00:00", "Z"),
                "questionsPerLevel": 1,
            },
            "levels": [_level_summary(conn, user_id, level) for level in LEVELS],
            "stats": (
                {
                    "totalPoints": me["points"] if me else 0,
                    "solved": me["solved"] if me else 0,
                    "attempted": me["attempts"] if me else 0,
                    "rank": me["rank"] if me else None,
                }
                if user_id
                else None
            ),
            "leaderboardPreview": [_public_entry(row) for row in rows[:5]],
        }


def _leaderboard_rows(conn, scope: str) -> list[dict]:
    where = "WHERE a.attempt_date >= ?" if scope == "week" else ""
    params = (_week_start(),) if scope == "week" else ()
    rows = conn.execute(
        f"""
        SELECT u.id AS user_id, u.username, u.username_lower,
               SUM(a.points) AS points,
               SUM(CASE WHEN a.outcome = 'solved' THEN 1 ELSE 0 END) AS solved,
               COUNT(a.id) AS attempts,
               COALESCE(MAX(CASE WHEN a.points > 0 THEN a.finished_at END), MIN(a.started_at)) AS tiebreak
        FROM competition_attempts a
        JOIN users u ON u.id = a.user_id
        {where}
        GROUP BY u.id
        ORDER BY points DESC, solved DESC, tiebreak ASC, u.username_lower ASC
        """,
        params,
    ).fetchall()
    return [
        {
            "user_id": row["user_id"],
            "username": row["username"],
            "points": row["points"],
            "solved": row["solved"],
            "attempts": row["attempts"],
            "rank": rank,
        }
        for rank, row in enumerate(rows, start=1)
    ]


def _public_entry(row: dict) -> dict:
    return {
        "rank": row["rank"],
        "username": row["username"],
        "points": row["points"],
        "solved": row["solved"],
        "attempts": row["attempts"],
    }


def leaderboard(scope: str, user_id: int | None) -> dict:
    if scope not in {"all", "week"}:
        raise HTTPException(400, "scope must be 'all' or 'week'.")
    with connection() as conn:
        _finalize_all(conn)
        rows = _leaderboard_rows(conn, scope)
        entries = [
            {**_public_entry(row), "isMe": row["user_id"] == user_id}
            for row in rows[:LEADERBOARD_SIZE]
        ]
        me_row = next((row for row in rows if row["user_id"] == user_id), None) if user_id else None
        return {
            "scope": scope,
            "weekStart": _week_start() if scope == "week" else None,
            "totalCompetitors": len(rows),
            "entries": entries,
            "me": {**_public_entry(me_row), "isMe": True} if me_row else None,
        }
