"""Structural checks for the competition content banks (no compiler needed)."""
from app.competition_data import COMPETITION_QUESTIONS
from app.competition_quiz_data import QUIZ_BANK

LEVELS = ("easy", "medium", "hard")


def test_thirty_questions_ten_per_level():
    assert len(COMPETITION_QUESTIONS) == 30
    ids = [question["id"] for question in COMPETITION_QUESTIONS]
    assert len(set(ids)) == len(ids)
    for level in LEVELS:
        questions = [question for question in COMPETITION_QUESTIONS if question["level"] == level]
        assert len(questions) == 10
        assert sorted(question["position"] for question in questions) == list(range(1, 11))
        for question in questions:
            assert question["id"].startswith(f"{level}-")


def test_questions_have_complete_content_and_tests():
    for question in COMPETITION_QUESTIONS:
        assert question["kind"] in {"complete", "fix"}
        assert question["statement"].strip()
        assert question["explanation"].strip()
        assert question["time_limit_ms"] > 0
        assert question["memory_mb"] > 0
        for field in ("starter", "solution"):
            assert "#include" in question[field]
            assert "int main" in question[field]
        assert question["starter"] != question["solution"]
        tests = question["tests"]
        assert len(tests) == 4
        assert [test["hidden"] for test in tests] == [False, False, True, True]
        inputs = [test["input"] for test in tests]
        assert len(set(inputs)) == len(inputs), f"duplicate inputs in {question['id']}"
        for test in tests:
            assert isinstance(test["input"], str) and test["input"]
            assert isinstance(test["expected"], str) and test["expected"]


def test_quiz_bank_has_twenty_questions_per_level():
    assert set(QUIZ_BANK) == set(LEVELS)
    seen = set()
    for level, questions in QUIZ_BANK.items():
        assert len(questions) == 20
        for question in questions:
            assert question["id"] not in seen
            seen.add(question["id"])
            assert question["id"].startswith(f"{level}-q")
            assert question["prompt"].strip()
            assert question["explanation"].strip()
            assert len(question["options"]) == 4
            assert all(isinstance(option, str) and option.strip() for option in question["options"])
            assert isinstance(question["correct"], int)
            assert 0 <= question["correct"] <= 3
