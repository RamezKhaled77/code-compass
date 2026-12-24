"""Community Trace Thread API, validation, moderation, and badge tests."""
import json
import logging
from datetime import datetime, timedelta, timezone

import pytest

from app import auth, community, db


_USERNAME_MAP = {}
_USERNAME_SEQUENCE = 0


def _actual_username(username):
    """Map readable test names to unique names satisfying the real auth rules."""
    global _USERNAME_SEQUENCE
    if username not in _USERNAME_MAP:
        _USERNAME_SEQUENCE += 1
        safe = "".join(char for char in username if char.isalnum() or char == "_")
        _USERNAME_MAP[username] = f"{safe[:14]}_{_USERNAME_SEQUENCE}"
    return _USERNAME_MAP[username]


@pytest.fixture(autouse=True)
def clean_community(client, monkeypatch):
    _USERNAME_MAP.clear()
    client.cookies.clear()
    auth.login_rate_limiter.reset()
    monkeypatch.setattr(community, "REPORT_THRESHOLD", 3)
    monkeypatch.setattr(community, "REPORTER_MIN_AGE_HOURS", 24)
    with db.connection() as conn:
        conn.execute("UPDATE community_posts SET accepted_comment_id=NULL")
        for table in (
            "community_votes",
            "community_reports",
            "community_tags",
            "community_badges",
            "community_comments",
            "community_posts",
        ):
            conn.execute(f"DELETE FROM {table}")
    yield
    client.cookies.clear()
    auth.login_rate_limiter.reset()


def _age_user(user_id, hours=25):
    created_at = datetime.now(timezone.utc) - timedelta(hours=hours)
    with db.connection() as conn:
        conn.execute(
            "UPDATE users SET created_at=? WHERE id=?",
            (created_at.strftime("%Y-%m-%d %H:%M:%S"), user_id),
        )


def _register(client, username, password="Password123", *, age_hours=25):
    response = client.post(
        "/api/auth/register",
        json={"username": _actual_username(username), "password": password},
    )
    assert response.status_code == 201, response.text
    user = response.json()["user"]
    if age_hours is not None:
        _age_user(user["id"], age_hours)
    return user


def _login(client, username, password="Password123"):
    client.cookies.clear()
    response = client.post(
        "/api/auth/login",
        json={"username": _actual_username(username), "password": password},
    )
    assert response.status_code == 200, response.text
    return response.json()["user"]


def _trace(step_count=1):
    return {
        "steps": [
            {
                "step": index,
                "line": index + 1,
                "function": "main",
                "locals": [{"name": "i", "type": "int", "value": str(index)}],
                "stack": [{"function": "main", "line": index + 1}],
                "arrays": [
                    {
                        "name": "a",
                        "type": "int[2]",
                        "values": ["1", "2"],
                        "indexable": True,
                    }
                ],
                "array_accesses": [{"array": "a", "index": 0, "expr": "i"}],
            }
            for index in range(step_count)
        ],
        "truncated": False,
        "stdout": "5\n",
        "source": "int main(){return 0;}",
        "compiler_output": "",
    }


def _create_post(client, **overrides):
    payload = {
        "title": "Why does this trace go wrong?",
        "body_md": "The answer changes after this loop.",
        "problem_id": "sum-two",
        "problem_title": "Sum Two",
        "code": "int main(){return 0;}",
        "tags": ["wa", "debugging"],
    }
    payload.update(overrides)
    response = client.post("/api/community/posts", json=payload)
    assert response.status_code == 201, response.text
    return response.json()["post"]


def _badge_keys(client):
    response = client.get("/api/community/me/badges")
    assert response.status_code == 200, response.text
    return [badge["badge_key"] for badge in response.json()["badges"]]


def test_public_reads_and_authenticated_writes(client):
    assert client.get("/api/community/posts").status_code == 200
    _register(client, "CommunityReader")
    post = _create_post(client)
    client.cookies.clear()
    assert client.get(f"/api/community/posts/{post['id']}").status_code == 200

    writes = [
        ("POST", "/api/community/posts", {"title": "x", "body_md": "y"}),
        ("POST", f"/api/community/posts/{post['id']}/comments", {"body_md": "hello"}),
        ("POST", f"/api/community/posts/{post['id']}/accept/1", None),
        ("POST", f"/api/community/posts/{post['id']}/vote", None),
        ("POST", f"/api/community/posts/{post['id']}/report", {"reason": "spam"}),
        ("DELETE", f"/api/community/posts/{post['id']}", None),
        ("POST", f"/api/community/admin/posts/{post['id']}/restore", None),
        ("GET", "/api/community/me/badges", None),
    ]
    for method, path, body in writes:
        response = client.request(method, path, json=body)
        assert response.status_code == 401, (method, path, response.text)
        assert response.json() == {"detail": "Not signed in"}


@pytest.mark.parametrize(
    "field,value",
    [
        ("title", ""),
        ("title", "x" * 151),
        ("body_md", ""),
        ("body_md", "x" * 10_001),
        ("code", "x" * 20_001),
    ],
)
def test_post_validation_limits(client, field, value):
    _register(client, f"PostLimit{field}")
    response = client.post(
        "/api/community/posts",
        json={"title": "Valid title", "body_md": "Valid body", field: value},
    )
    assert response.status_code == 400, response.text
    assert isinstance(response.json()["detail"], str)


def test_comment_validation_limits(client):
    _register(client, "CommentLimitAuthor")
    post = _create_post(client)
    _register(client, "CommentLimitWriter")
    for body in ("", "x" * 3001):
        response = client.post(
            f"/api/community/posts/{post['id']}/comments", json={"body_md": body}
        )
        assert response.status_code == 400, response.text
        assert isinstance(response.json()["detail"], str)


@pytest.mark.parametrize(
    "tags",
    [
        ["a", "b", "c", "d", "e", "f"],
        ["bad_tag"],
        [""],
        ["x" * 25],
        ["valid", 3],
        "not-a-list",
    ],
)
def test_tag_validation(client, tags):
    _register(client, "TagValidation")
    response = client.post(
        "/api/community/posts",
        json={"title": "Tags", "body_md": "Body", "tags": tags},
    )
    assert response.status_code == 400, response.text


def test_tags_are_normalized_and_deduplicated(client):
    _register(client, "TagNormalization")
    post = _create_post(client, tags=["WA", "wa", "binary-search"])
    assert post["tags"] == ["binary-search", "wa"]


def test_trace_whitelist_strips_unknown_fields_at_every_level(client):
    _register(client, "TraceWhitelist")
    trace = _trace()
    trace["unknown_root"] = {"html": "<script>alert(1)</script>"}
    trace["verdict"] = "WA"
    trace["error"] = "Tracer timed out."
    step = trace["steps"][0]
    step["unknown_step"] = "drop me"
    step["locals"][0]["unknown_local"] = "drop me"
    step["stack"][0]["file"] = "main.cpp"
    step["arrays"][0]["unknown_array"] = [1, 2, 3]
    step["array_accesses"][0]["unknown_access"] = True
    post = _create_post(client, trace_json=trace, trace_engine="backend")

    stored = post["trace_json"]
    assert set(stored) == {
        "steps",
        "truncated",
        "stdout",
        "source",
        "compiler_output",
        "verdict",
        "error",
    }
    assert set(stored["steps"][0]) == {
        "step",
        "line",
        "function",
        "locals",
        "stack",
        "arrays",
        "array_accesses",
    }
    assert set(stored["steps"][0]["locals"][0]) == {"name", "type", "value"}
    assert set(stored["steps"][0]["stack"][0]) == {"function", "line"}
    assert set(stored["steps"][0]["arrays"][0]) == {
        "name",
        "type",
        "values",
        "indexable",
    }
    assert set(stored["steps"][0]["array_accesses"][0]) == {"array", "index", "expr"}
    assert post["trace_steps"] == 1
    assert post["trace_truncated"] is False
    with db.connection() as conn:
        raw = conn.execute(
            "SELECT trace_json FROM community_posts WHERE id=?", (post["id"],)
        ).fetchone()[0]
    assert "drop me" not in raw
    assert "unknown_root" not in raw
    assert json.loads(raw) == stored


@pytest.mark.parametrize(
    "trace",
    [
        [],
        {"steps": {}, "truncated": False, "stdout": ""},
        {"steps": [], "truncated": "no", "stdout": ""},
        {"steps": [], "truncated": False, "stdout": 3},
        {"steps": [], "truncated": False, "stdout": "", "verdict": "OK"},
        {"steps": [{"step": True}], "truncated": False, "stdout": ""},
        {
            "steps": [
                {
                    "step": 0,
                    "line": 1,
                    "function": "main",
                    "locals": [],
                    "stack": [],
                    "arrays": [
                        {
                            "name": "m",
                            "type": "map",
                            "values": ["1"],
                            "keys": [],
                            "indexable": False,
                        }
                    ],
                    "array_accesses": [],
                }
            ],
            "truncated": False,
            "stdout": "",
        },
    ],
)
def test_malformed_trace_returns_400(client, trace):
    _register(client, "MalformedTrace")
    response = client.post(
        "/api/community/posts",
        json={"title": "Trace", "body_md": "Body", "trace_json": trace},
    )
    assert response.status_code == 400, response.text
    assert "trace" in response.json()["detail"].lower()


def test_trace_step_and_serialized_size_limits(client):
    _register(client, "TraceSizeLimits")
    too_many = _trace(2001)
    response = client.post(
        "/api/community/posts",
        json={"title": "Trace", "body_md": "Body", "trace_json": too_many},
    )
    assert response.status_code == 400, response.text
    assert "2001" in response.json()["detail"]

    oversized = _trace()
    oversized["source"] = "x" * (512 * 1024)
    response = client.post(
        "/api/community/posts",
        json={"title": "Trace", "body_md": "Body", "trace_json": oversized},
    )
    assert response.status_code == 400, response.text
    assert "bytes" in response.json()["detail"]


def test_non_finite_trace_number_returns_400(client):
    _register(client, "TraceFiniteNumber")
    trace = _trace()
    trace["steps"][0]["arrays"][0]["values"] = [float("nan")]
    body = json.dumps(
        {"title": "Trace", "body_md": "Body", "trace_json": trace}, allow_nan=True
    )
    response = client.post(
        "/api/community/posts",
        content=body,
        headers={"content-type": "application/json"},
    )
    # Python's JSON parser accepts the non-standard NaN token, so the whitelist
    # itself must reject the non-finite float with a clean 400.
    assert response.status_code == 400, response.text
    assert "finite" in response.json()["detail"]


def test_trace_engine_requires_a_trace(client):
    _register(client, "TraceEngineValidation")
    response = client.post(
        "/api/community/posts",
        json={"title": "Trace", "body_md": "Body", "trace_engine": "backend"},
    )
    assert response.status_code == 400


@pytest.mark.parametrize("path", ["/api/community/posts", "/api/community/posts/1/comments"])
def test_community_endpoints_use_existing_one_mb_body_limit(client, path):
    _register(client, "CommunityBodyLimit")
    if path.endswith("comments"):
        _create_post(client)
    sentinel = "COMMUNITY-SENTINEL-" + "x" * (1024 * 1024)
    payload = {"title": "Title", "body_md": "Body", "unknown": sentinel}
    response = client.post(path, json=payload)
    assert response.status_code == 413, response.text
    assert "COMMUNITY-SENTINEL" not in response.text


def test_list_excludes_hidden_deleted_and_heavy_trace_fields(client):
    _register(client, "FeedAuthor")
    visible = _create_post(client, trace_json=_trace(), trace_engine="backend")
    hidden = _create_post(client, title="Hidden post")
    deleted = _create_post(client, title="Deleted post")
    with db.connection() as conn:
        conn.execute(
            "UPDATE community_posts SET status='hidden',hidden_reason='reports' WHERE id=?",
            (hidden["id"],),
        )
        conn.execute(
            "UPDATE community_posts SET status='deleted',hidden_reason='author' WHERE id=?",
            (deleted["id"],),
        )
    client.cookies.clear()
    response = client.get("/api/community/posts")
    assert response.status_code == 200
    body = response.json()
    assert body["total"] == 1
    assert [item["id"] for item in body["items"]] == [visible["id"]]
    item = body["items"][0]
    assert item["has_trace"] is True
    assert item["has_code"] is True
    assert "trace_json" not in item
    assert "trace_engine" not in item
    assert "code" not in item
    assert "body_md" not in item


def test_list_filters_sort_unanswered_and_pagination_cap(client):
    _register(client, "FeedFilterAuthor")
    first = _create_post(client, title="First", tags=["graphs"], problem_id="sum-two")
    second = _create_post(
        client, title="Second", tags=["dp"], problem_id="custom-local", code=None
    )
    _register(client, "FeedFilterCommenter")
    comment = client.post(
        f"/api/community/posts/{second['id']}/comments", json={"body_md": "Answer"}
    ).json()["comment"]
    _login(client, "FeedFilterAuthor")
    accept = client.post(f"/api/community/posts/{second['id']}/accept/{comment['id']}")
    assert accept.status_code == 200

    assert client.get("/api/community/posts?tag=graphs").json()["total"] == 1
    assert client.get("/api/community/posts?problem_id=custom-local").json()["total"] == 1
    unanswered = client.get("/api/community/posts?unanswered=true").json()
    assert [item["id"] for item in unanswered["items"]] == [first["id"]]
    capped = client.get("/api/community/posts?page_size=500").json()
    assert capped["page_size"] == 50
    empty_page = client.get("/api/community/posts?page=99").json()
    assert empty_page["items"] == []
    assert empty_page["has_more"] is False
    assert client.get("/api/community/posts?sort=invalid").status_code == 400


def test_oversized_page_and_ids_return_clean_errors(client):
    assert client.get("/api/community/posts?page=1000000000000000000000000000000").status_code == 400
    huge = "999999999999999999999999999999"
    assert client.get(f"/api/community/posts/{huge}").status_code == 404
    _register(client, "HugeIdVoter")
    assert client.post(f"/api/community/posts/{huge}/vote").status_code == 404


def test_report_threshold_duplicates_author_view_and_admin_restore(client, monkeypatch, caplog):
    caplog.set_level(logging.WARNING, logger="cpjudge.community")
    _register(client, "ReportPostAuthor")
    post = _create_post(client)
    for index in range(1, 4):
        _register(client, f"EligibleReporter{index}")
        response = client.post(
            f"/api/community/posts/{post['id']}/report", json={"reason": "spam"}
        )
        assert response.status_code == 200, response.text
        assert response.json()["report_count"] == index
        assert response.json()["hidden"] is (index == 3)
        if index == 2:
            duplicate = client.post(
                f"/api/community/posts/{post['id']}/report", json={"reason": "abuse"}
            )
            assert duplicate.status_code == 409
            assert client.get(f"/api/community/posts/{post['id']}").status_code == 200

    client.cookies.clear()
    assert client.get(f"/api/community/posts/{post['id']}").status_code == 404
    assert client.get("/api/community/posts").json()["total"] == 0
    _login(client, "EligibleReporter1")
    assert client.get(f"/api/community/posts/{post['id']}").status_code == 404

    _login(client, "ReportPostAuthor")
    author_view = client.get(f"/api/community/posts/{post['id']}")
    assert author_view.status_code == 200
    assert author_view.json()["post"]["hidden"] is True
    assert author_view.json()["post"]["status"] == "hidden"
    assert "3 eligible" in author_view.json()["post"]["hidden_reason"]

    _register(client, "NotCommunityAdmin")
    monkeypatch.setattr(auth, "ADMINS", set())
    rejected = client.post(f"/api/community/admin/posts/{post['id']}/restore")
    assert rejected.status_code == 403
    admin_user = _register(client, "CommunityRestoreAdmin")
    monkeypatch.setattr(auth, "ADMINS", {admin_user["username"].lower()})
    restored = client.post(f"/api/community/admin/posts/{post['id']}/restore")
    assert restored.status_code == 200, restored.text
    assert restored.json() == {"ok": True, "status": "visible", "restored": True}
    client.cookies.clear()
    public_view = client.get(f"/api/community/posts/{post['id']}")
    assert public_view.status_code == 200
    assert public_view.json()["post"]["hidden_reason"] is None
    assert "community auto-hide" in caplog.text
    assert "community admin restore" in caplog.text

    # Restoring dismisses the old reports; one new report must not immediately re-hide.
    _register(client, "RestoredPostReporter")
    after_restore = client.post(
        f"/api/community/posts/{post['id']}/report", json={"reason": "spam"}
    )
    assert after_restore.status_code == 200
    assert after_restore.json()["report_count"] == 1
    assert after_restore.json()["hidden"] is False
    assert client.get(f"/api/community/posts/{post['id']}").status_code == 200


def test_new_reporter_and_self_report_do_not_count(client):
    _register(client, "ReportAgeAuthor")
    post = _create_post(client)
    _register(client, "TooNewReporter", age_hours=1)
    too_new = client.post(
        f"/api/community/posts/{post['id']}/report", json={"reason": "spam"}
    )
    assert too_new.status_code == 403
    assert "24 hours" in too_new.json()["detail"]
    with db.connection() as conn:
        count = conn.execute("SELECT COUNT(*) FROM community_reports").fetchone()[0]
    assert count == 0

    _login(client, "ReportAgeAuthor")
    own = client.post(
        f"/api/community/posts/{post['id']}/report", json={"reason": "other"}
    )
    assert own.status_code == 403
    assert client.get(f"/api/community/posts/{post['id']}").status_code == 200

    for index in range(2):
        _register(client, f"AgeEligibleReporter{index}")
        response = client.post(
            f"/api/community/posts/{post['id']}/report", json={"reason": "spam"}
        )
        assert response.status_code == 200
        assert response.json()["report_count"] == index + 1
        assert response.json()["hidden"] is False
    assert client.get(f"/api/community/posts/{post['id']}").status_code == 200


def test_hidden_post_blocks_votes_and_reports_on_its_comments(client):
    _register(client, "HiddenParentAuthor")
    post = _create_post(client)
    _register(client, "HiddenParentCommenter")
    comment = client.post(
        f"/api/community/posts/{post['id']}/comments", json={"body_md": "Visible comment"}
    ).json()["comment"]
    with db.connection() as conn:
        conn.execute(
            "UPDATE community_posts SET status='hidden',hidden_reason='reports' WHERE id=?",
            (post["id"],),
        )
    _register(client, "HiddenParentOther")
    assert client.post(f"/api/community/comments/{comment['id']}/vote").status_code == 404
    assert client.post(
        f"/api/community/comments/{comment['id']}/report", json={"reason": "spam"}
    ).status_code == 404


def test_comment_auto_hide_clears_acceptance_and_is_visible_to_comment_author(client):
    _register(client, "CommentHidePostAuthor")
    post = _create_post(client)
    _register(client, "CommentHideAuthor")
    comment = client.post(
        f"/api/community/posts/{post['id']}/comments", json={"body_md": "Try this fix."}
    ).json()["comment"]
    _login(client, "CommentHidePostAuthor")
    assert client.post(
        f"/api/community/posts/{post['id']}/accept/{comment['id']}"
    ).status_code == 200
    for index in range(3):
        _register(client, f"CommentHideReporter{index}")
        response = client.post(
            f"/api/community/comments/{comment['id']}/report", json={"reason": "abuse"}
        )
        assert response.status_code == 200
    assert response.json()["hidden"] is True

    client.cookies.clear()
    public_detail = client.get(f"/api/community/posts/{post['id']}").json()
    assert public_detail["comments"] == []
    assert public_detail["post"]["accepted_comment_id"] is None
    _login(client, "CommentHidePostAuthor")
    post_author_detail = client.get(f"/api/community/posts/{post['id']}").json()
    assert post_author_detail["comments"] == []
    _login(client, "CommentHideAuthor")
    author_detail = client.get(f"/api/community/posts/{post['id']}").json()
    assert len(author_detail["comments"]) == 1
    assert author_detail["comments"][0]["status"] == "hidden"
    assert author_detail["comments"][0]["hidden"] is True


def test_vote_rejects_self_and_toggle_recalculates_score(client):
    _register(client, "VotePostAuthor")
    post = _create_post(client)
    own = client.post(f"/api/community/posts/{post['id']}/vote")
    assert own.status_code == 400
    _register(client, "VoteCommentAuthor")
    comment = client.post(
        f"/api/community/posts/{post['id']}/comments", json={"body_md": "A comment"}
    ).json()["comment"]
    _register(client, "VoteOtherUser")
    for expected_voted, expected_score in ((True, 1), (False, 0), (True, 1)):
        response = client.post(f"/api/community/posts/{post['id']}/vote")
        assert response.status_code == 200
        assert response.json() == {"voted": expected_voted, "score": expected_score}
        with db.connection() as conn:
            cached = conn.execute(
                "SELECT score FROM community_posts WHERE id=?", (post["id"],)
            ).fetchone()[0]
            rows = conn.execute(
                "SELECT COUNT(*) FROM community_votes WHERE target_type='post' AND target_id=?",
                (post["id"],),
            ).fetchone()[0]
        assert cached == rows == expected_score
    comment_vote = client.post(f"/api/community/comments/{comment['id']}/vote")
    assert comment_vote.status_code == 200
    assert comment_vote.json() == {"voted": True, "score": 1}


def test_accept_requires_post_author_and_comment_from_same_post(client):
    _register(client, "AcceptFirstAuthor")
    first = _create_post(client, title="First question")
    second = _create_post(client, title="Second question")
    _register(client, "AcceptCommentAuthor")
    first_comment = client.post(
        f"/api/community/posts/{first['id']}/comments", json={"body_md": "First answer"}
    ).json()["comment"]
    second_comment = client.post(
        f"/api/community/posts/{second['id']}/comments", json={"body_md": "Second answer"}
    ).json()["comment"]
    wrong_author = client.post(
        f"/api/community/posts/{first['id']}/accept/{first_comment['id']}"
    )
    assert wrong_author.status_code == 403

    _login(client, "AcceptFirstAuthor")
    wrong_post = client.post(
        f"/api/community/posts/{first['id']}/accept/{second_comment['id']}"
    )
    assert wrong_post.status_code == 404
    for _ in range(2):
        accepted = client.post(
            f"/api/community/posts/{first['id']}/accept/{first_comment['id']}"
        )
        assert accepted.status_code == 200
        assert accepted.json()["accepted_comment_id"] == first_comment["id"]
    _login(client, "AcceptCommentAuthor")
    assert _badge_keys(client).count("accepted_answer") == 1


def test_post_rate_limit_returns_429_and_is_per_user(client):
    _register(client, "PostRateAuthor")
    for index in range(5):
        _create_post(client, title=f"Rate limited post {index}")
    limited = client.post(
        "/api/community/posts", json={"title": "One too many", "body_md": "Body"}
    )
    assert limited.status_code == 429, limited.text
    assert "5 posts" in limited.json()["detail"]
    assert int(limited.headers["retry-after"]) >= 1

    _register(client, "PostRateOtherAuthor")
    assert client.post(
        "/api/community/posts", json={"title": "Other user", "body_md": "Body"}
    ).status_code == 201


def test_comment_rate_limit_returns_429(client):
    _register(client, "CommentRatePostAuthor")
    post = _create_post(client)
    _register(client, "CommentRateWriter")
    for index in range(20):
        response = client.post(
            f"/api/community/posts/{post['id']}/comments",
            json={"body_md": f"Comment {index}"},
        )
        assert response.status_code == 201, response.text
    limited = client.post(
        f"/api/community/posts/{post['id']}/comments", json={"body_md": "Too many"}
    )
    assert limited.status_code == 429, limited.text
    assert "20 comments" in limited.json()["detail"]
    assert int(limited.headers["retry-after"]) >= 1


def test_report_rate_limit_is_db_backed_and_returns_429(client):
    _register(client, "ReportRatePostAuthor")
    post = _create_post(client)
    reporter = _register(client, "ReportRateReporter")
    with db.connection() as conn:
        conn.executemany(
            "INSERT INTO community_reports (reporter_id,target_type,target_id,reason) "
            "VALUES (?,'post',?,'spam')",
            [(reporter["id"], 10_000 + index) for index in range(30)],
        )
    limited = client.post(
        f"/api/community/posts/{post['id']}/report", json={"reason": "spam"}
    )
    assert limited.status_code == 429, limited.text
    assert "30 reports" in limited.json()["detail"]
    assert int(limited.headers["retry-after"]) >= 1


def test_first_post_comment_and_trace_badges_are_awarded_exactly_once(client):
    _register(client, "BadgeActionUser")
    _create_post(client, title="No trace yet", trace_json=None)
    assert _badge_keys(client) == ["first_post"]
    post = _create_post(client, title="Trace shared", trace_json=_trace())
    _create_post(client, title="Trace shared again", trace_json=_trace())
    client.post(f"/api/community/posts/{post['id']}/comments", json={"body_md": "First"})
    client.post(f"/api/community/posts/{post['id']}/comments", json={"body_md": "Second"})
    badges = _badge_keys(client)
    assert badges.count("first_post") == 1
    assert badges.count("trace_sharer") == 1
    assert badges.count("first_comment") == 1
    assert set(badges) == {"first_post", "trace_sharer", "first_comment"}


def test_well_received_badge_at_five_votes_only_once(client):
    _register(client, "WellReceivedAuthor")
    post = _create_post(client)
    for index in range(5):
        _register(client, f"WellReceivedVoter{index}")
        response = client.post(f"/api/community/posts/{post['id']}/vote")
        assert response.status_code == 200
    assert response.json()["score"] == 5
    _login(client, "WellReceivedAuthor")
    assert _badge_keys(client).count("well_received") == 1

    _login(client, "WellReceivedVoter4")
    assert client.post(f"/api/community/posts/{post['id']}/vote").json()["score"] == 4
    assert client.post(f"/api/community/posts/{post['id']}/vote").json()["score"] == 5
    with db.connection() as conn:
        count = conn.execute(
            "SELECT COUNT(*) FROM community_badges WHERE badge_key='well_received'"
        ).fetchone()[0]
    assert count == 1


def test_soft_delete_hides_post_and_comment_from_others(client):
    _register(client, "SoftDeletePostAuthor")
    post = _create_post(client)
    _register(client, "SoftDeleteCommentAuthor")
    comment = client.post(
        f"/api/community/posts/{post['id']}/comments", json={"body_md": "Delete me"}
    ).json()["comment"]
    _login(client, "SoftDeletePostAuthor")
    assert client.post(
        f"/api/community/posts/{post['id']}/accept/{comment['id']}"
    ).status_code == 200
    _login(client, "SoftDeleteCommentAuthor")
    assert client.delete(f"/api/community/posts/{post['id']}").status_code == 403
    assert client.delete(f"/api/community/comments/{comment['id']}").status_code == 200
    client.cookies.clear()
    detail = client.get(f"/api/community/posts/{post['id']}").json()
    assert detail["comments"] == []
    assert detail["post"]["accepted_comment_id"] is None

    _login(client, "SoftDeleteCommentAuthor")
    own_detail = client.get(f"/api/community/posts/{post['id']}").json()
    assert own_detail["comments"][0]["status"] == "deleted"

    _login(client, "SoftDeletePostAuthor")
    assert client.delete(f"/api/community/posts/{post['id']}").status_code == 200
    client.cookies.clear()
    assert client.get(f"/api/community/posts/{post['id']}").status_code == 404
    assert client.get("/api/community/posts").json()["total"] == 0
    _login(client, "SoftDeletePostAuthor")
    deleted = client.get(f"/api/community/posts/{post['id']}").json()["post"]
    assert deleted["status"] == "deleted"
    assert deleted["hidden_reason"] == "Deleted by author."


def test_restore_edge_cases_and_comment_restore(client, monkeypatch):
    _register(client, "RestoreEdgeAuthor")
    deleted_post = _create_post(client, title="Author deleted")
    assert client.delete(f"/api/community/posts/{deleted_post['id']}").status_code == 200
    visible_post = _create_post(client, title="Still visible")

    admin_user = _register(client, "RestoreEdgeAdmin")
    monkeypatch.setattr(auth, "ADMINS", {admin_user["username"].lower()})
    rejected_deleted = client.post(
        f"/api/community/admin/posts/{deleted_post['id']}/restore"
    )
    assert rejected_deleted.status_code == 409
    visible_restore = client.post(
        f"/api/community/admin/posts/{visible_post['id']}/restore"
    )
    assert visible_restore.status_code == 200
    assert visible_restore.json() == {"ok": True, "status": "visible", "restored": False}

    _register(client, "RestoreEdgeCommenter")
    comment = client.post(
        f"/api/community/posts/{visible_post['id']}/comments",
        json={"body_md": "Restore me"},
    ).json()["comment"]
    monkeypatch.setattr(community, "REPORT_THRESHOLD", 1)
    _register(client, "RestoreEdgeReporter")
    assert client.post(
        f"/api/community/comments/{comment['id']}/report", json={"reason": "spam"}
    ).json()["hidden"] is True
    _login(client, "RestoreEdgeAdmin")
    restored = client.post(f"/api/community/admin/comments/{comment['id']}/restore")
    assert restored.status_code == 200
    assert restored.json() == {"ok": True, "status": "visible", "restored": True}
    client.cookies.clear()
    detail = client.get(f"/api/community/posts/{visible_post['id']}").json()
    assert [item["id"] for item in detail["comments"]] == [comment["id"]]


def test_admin_user_delete_cascades_votes_comments_and_recomputes_score(client, monkeypatch):
    _register(client, "CascadeAuthor")
    post = _create_post(client)
    _register(client, "CascadeCommenter")
    comment = client.post(
        f"/api/community/posts/{post['id']}/comments", json={"body_md": "Accepted"}
    ).json()["comment"]
    _login(client, "CascadeAuthor")
    assert client.post(
        f"/api/community/posts/{post['id']}/accept/{comment['id']}"
    ).status_code == 200
    voter = _register(client, "CascadeVoter")
    assert client.post(f"/api/community/posts/{post['id']}/vote").json()["score"] == 1
    admin_user = _register(client, "CascadeAdmin")
    monkeypatch.setattr(auth, "ADMINS", {admin_user["username"].lower()})

    assert client.delete(f"/api/admin/users/{voter['username']}").status_code == 200
    with db.connection() as conn:
        score = conn.execute(
            "SELECT score FROM community_posts WHERE id=?", (post["id"],)
        ).fetchone()[0]
        votes = conn.execute(
            "SELECT COUNT(*) FROM community_votes WHERE target_type='post' AND target_id=?",
            (post["id"],),
        ).fetchone()[0]
    assert score == votes == 0

    commenter_username = _actual_username("CascadeCommenter")
    assert client.delete(f"/api/admin/users/{commenter_username}").status_code == 200
    _login(client, "CascadeAuthor")
    detail = client.get(f"/api/community/posts/{post['id']}").json()
    assert detail["comments"] == []
    assert detail["post"]["accepted_comment_id"] is None


@pytest.mark.docker
def test_real_backend_trace_response_is_accepted_as_snapshot(client):
    _register(client, "RealTraceSnapshotUser")
    traced = client.post(
        "/api/trace",
        json={
            "code": "#include <iostream>\nint main(){int a[2]={1,2};std::cout<<a[1];}",
            "input": "",
            "max_steps": 100,
        },
    )
    assert traced.status_code == 200, traced.text
    snapshot = traced.json()
    assert "error" not in snapshot, snapshot
    assert snapshot["steps"]
    post = _create_post(client, trace_json=snapshot, trace_engine="backend")
    assert post["trace_steps"] == len(snapshot["steps"])
    assert post["trace_json"]["source"] == snapshot["source"]
