"""Community Trace Thread: posts, comments, votes, reports, and badges."""
from __future__ import annotations

import json
import logging
import math
import os
import re
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from typing import Any, Iterator

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel

from . import auth
from .db import connection

logger = logging.getLogger("cpjudge.community")
router = APIRouter()


def _env_int(name: str, default: int, *, minimum: int = 1) -> int:
    raw = os.environ.get(name)
    if raw is None:
        return default
    try:
        value = int(raw)
    except ValueError as exc:
        raise ValueError(f"{name} must be an integer, got {raw!r}") from exc
    if value < minimum:
        raise ValueError(f"{name} must be at least {minimum}, got {value}")
    return value


REPORT_THRESHOLD = _env_int("CPJUDGE_COMMUNITY_REPORT_THRESHOLD", 3)
REPORTER_MIN_AGE_HOURS = _env_int(
    "CPJUDGE_COMMUNITY_REPORTER_MIN_AGE_HOURS", 24, minimum=0
)
POSTS_PER_HOUR = 5
COMMENTS_PER_HOUR = 20
REPORTS_PER_DAY = 30
MAX_PAGE_SIZE = 50
MAX_TRACE_BYTES = 512 * 1024
MAX_TRACE_STEPS = 2000
TAG_RE = re.compile(r"^[a-z0-9-]{1,24}$")
REPORT_REASONS = {"spam", "abuse", "off_topic", "other"}
TRACE_VERDICTS = {"AC", "WA", "TLE", "RE", "CE"}
SQLITE_INT_MIN = -(2**63)
SQLITE_INT_MAX = 2**63 - 1


class PostIn(BaseModel):
    title: Any
    body_md: Any
    type: Any = "question"
    problem_id: Any = None
    problem_title: Any = None
    code: Any = None
    trace_json: Any = None
    trace_engine: Any = None
    tags: Any = None


class CommentIn(BaseModel):
    body_md: Any


class ReportIn(BaseModel):
    reason: Any = "other"


def init_db() -> None:
    """Create only community-owned tables; existing feature tables are untouched."""
    with connection() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS community_posts (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                author_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                type TEXT NOT NULL DEFAULT 'question',
                title TEXT NOT NULL,
                body_md TEXT NOT NULL,
                problem_id TEXT,
                problem_title TEXT,
                code TEXT,
                trace_json TEXT,
                trace_engine TEXT,
                trace_steps INTEGER,
                trace_truncated INTEGER CHECK(trace_truncated IN (0, 1)),
                status TEXT NOT NULL DEFAULT 'visible'
                    CHECK(status IN ('visible', 'hidden', 'deleted')),
                hidden_reason TEXT,
                hidden_at TEXT,
                accepted_comment_id INTEGER REFERENCES community_comments(id) ON DELETE SET NULL,
                score INTEGER NOT NULL DEFAULT 0 CHECK(score >= 0),
                created_at TEXT NOT NULL DEFAULT (datetime('now')),
                updated_at TEXT NOT NULL DEFAULT (datetime('now'))
            );
            CREATE TABLE IF NOT EXISTS community_comments (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                post_id INTEGER NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
                author_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                body_md TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'visible'
                    CHECK(status IN ('visible', 'hidden', 'deleted')),
                hidden_reason TEXT,
                hidden_at TEXT,
                score INTEGER NOT NULL DEFAULT 0 CHECK(score >= 0),
                created_at TEXT NOT NULL DEFAULT (datetime('now'))
            );
            CREATE TABLE IF NOT EXISTS community_votes (
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                target_type TEXT NOT NULL CHECK(target_type IN ('post', 'comment')),
                target_id INTEGER NOT NULL,
                created_at TEXT NOT NULL DEFAULT (datetime('now')),
                PRIMARY KEY(user_id, target_type, target_id)
            );
            CREATE TABLE IF NOT EXISTS community_reports (
                reporter_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                target_type TEXT NOT NULL CHECK(target_type IN ('post', 'comment')),
                target_id INTEGER NOT NULL,
                reason TEXT NOT NULL,
                created_at TEXT NOT NULL DEFAULT (datetime('now')),
                PRIMARY KEY(reporter_id, target_type, target_id)
            );
            CREATE TABLE IF NOT EXISTS community_tags (
                post_id INTEGER NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
                tag TEXT NOT NULL,
                PRIMARY KEY(post_id, tag)
            );
            CREATE TABLE IF NOT EXISTS community_badges (
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                badge_key TEXT NOT NULL,
                awarded_at TEXT NOT NULL DEFAULT (datetime('now')),
                PRIMARY KEY(user_id, badge_key)
            );
            CREATE INDEX IF NOT EXISTS idx_community_posts_status_created
                ON community_posts(status, created_at DESC, id DESC);
            CREATE INDEX IF NOT EXISTS idx_community_posts_problem
                ON community_posts(problem_id, status, created_at DESC);
            CREATE INDEX IF NOT EXISTS idx_community_posts_author_created
                ON community_posts(author_id, created_at);
            CREATE INDEX IF NOT EXISTS idx_community_comments_post
                ON community_comments(post_id, status, created_at);
            CREATE INDEX IF NOT EXISTS idx_community_comments_author_created
                ON community_comments(author_id, created_at);
            CREATE INDEX IF NOT EXISTS idx_community_tags_tag
                ON community_tags(tag, post_id);
            CREATE INDEX IF NOT EXISTS idx_community_votes_target
                ON community_votes(target_type, target_id);
            CREATE INDEX IF NOT EXISTS idx_community_reports_target
                ON community_reports(target_type, target_id);
            CREATE INDEX IF NOT EXISTS idx_community_reports_reporter_created
                ON community_reports(reporter_id, created_at);
            CREATE TRIGGER IF NOT EXISTS trg_community_votes_after_delete
            AFTER DELETE ON community_votes
            BEGIN
                UPDATE community_posts
                SET score = (
                    SELECT COUNT(*) FROM community_votes
                    WHERE target_type='post' AND target_id=OLD.target_id
                )
                WHERE OLD.target_type='post' AND id=OLD.target_id;
                UPDATE community_comments
                SET score = (
                    SELECT COUNT(*) FROM community_votes
                    WHERE target_type='comment' AND target_id=OLD.target_id
                )
                WHERE OLD.target_type='comment' AND id=OLD.target_id;
            END;
            """
        )


@contextmanager
def _write_transaction() -> Iterator[Any]:
    """Serialize check-and-write sequences so counts and cached scores cannot race."""
    with connection() as conn:
        conn.execute("BEGIN IMMEDIATE")
        yield conn


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _format_datetime(value: datetime) -> str:
    return value.astimezone(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")


def _parse_datetime(value: Any) -> datetime | None:
    if not isinstance(value, str):
        return None
    try:
        parsed = datetime.fromisoformat(value)
    except ValueError:
        return None
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed.astimezone(timezone.utc)


def _required_text(value: Any, field: str, maximum: int) -> str:
    if not isinstance(value, str):
        raise HTTPException(400, f"{field} must be a string.")
    if not value.strip():
        raise HTTPException(400, f"{field} must not be empty.")
    if len(value) > maximum:
        raise HTTPException(
            400, f"{field} is {len(value)} characters; the maximum is {maximum}."
        )
    return value


def _optional_text(value: Any, field: str, maximum: int) -> str | None:
    if value is None:
        return None
    if not isinstance(value, str):
        raise HTTPException(400, f"{field} must be a string or null.")
    if len(value) > maximum:
        raise HTTPException(
            400, f"{field} is {len(value)} characters; the maximum is {maximum}."
        )
    return value


def _db_id(value: int, label: str) -> int:
    """Reject integers SQLite cannot bind, using the same 404 as an unknown id."""
    if value < SQLITE_INT_MIN or value > SQLITE_INT_MAX:
        raise HTTPException(404, f"{label} not found.")
    return value


def _trace_error(path: str, message: str) -> None:
    raise HTTPException(400, f"Invalid trace snapshot at {path}: {message}")


def _trace_string(value: Any, path: str, maximum: int = MAX_TRACE_BYTES) -> str:
    if not isinstance(value, str):
        _trace_error(path, "expected a string.")
    if len(value) > maximum:
        _trace_error(path, f"string exceeds {maximum} characters.")
    return value


def _trace_int(value: Any, path: str, *, minimum: int | None = None) -> int:
    if isinstance(value, bool) or not isinstance(value, int):
        _trace_error(path, "expected an integer.")
    if minimum is not None and value < minimum:
        _trace_error(path, f"must be at least {minimum}.")
    return value


def _trace_bool(value: Any, path: str) -> bool:
    if not isinstance(value, bool):
        _trace_error(path, "expected a boolean.")
    return value


def _trace_list(value: Any, path: str) -> list[Any]:
    if not isinstance(value, list):
        _trace_error(path, "expected a list.")
    return value


def _trace_object(value: Any, path: str) -> dict[str, Any]:
    if not isinstance(value, dict):
        _trace_error(path, "expected an object.")
    return value


def _trace_scalar(value: Any, path: str) -> str | int | float:
    if isinstance(value, bool):
        _trace_error(path, "expected a string or finite number, not a boolean.")
    if isinstance(value, str):
        return _trace_string(value, path)
    if isinstance(value, int):
        return value
    if isinstance(value, float) and math.isfinite(value):
        return value
    _trace_error(path, "expected a string or finite number.")
    raise AssertionError("unreachable")


def normalize_trace(value: Any) -> tuple[dict[str, Any], str]:
    """Whitelist the real /api/trace response and return normalized JSON text."""
    root = _trace_object(value, "$")
    steps_value = _trace_list(root.get("steps"), "$.steps")
    if len(steps_value) > MAX_TRACE_STEPS:
        _trace_error("$.steps", f"contains {len(steps_value)} steps; maximum is {MAX_TRACE_STEPS}.")

    normalized: dict[str, Any] = {
        "steps": [],
        "truncated": _trace_bool(root.get("truncated"), "$.truncated"),
        "stdout": _trace_string(root.get("stdout"), "$.stdout", MAX_TRACE_BYTES),
    }
    for key, maximum in (
        ("source", MAX_TRACE_BYTES),
        ("compiler_output", MAX_TRACE_BYTES),
        ("error", MAX_TRACE_BYTES),
    ):
        if key in root:
            normalized[key] = _trace_string(root[key], f"$.{key}", maximum)
    if "verdict" in root:
        verdict = _trace_string(root["verdict"], "$.verdict", 16)
        if verdict not in TRACE_VERDICTS:
            _trace_error("$.verdict", "unknown verdict.")
        normalized["verdict"] = verdict

    for index, raw_step in enumerate(steps_value):
        path = f"$.steps[{index}]"
        step = _trace_object(raw_step, path)
        locals_value = _trace_list(step.get("locals"), f"{path}.locals")
        stack_value = _trace_list(step.get("stack"), f"{path}.stack")
        arrays_value = _trace_list(step.get("arrays"), f"{path}.arrays")
        accesses_value = _trace_list(
            step.get("array_accesses"), f"{path}.array_accesses"
        )
        clean_step: dict[str, Any] = {
            "step": _trace_int(step.get("step"), f"{path}.step", minimum=0),
            "line": _trace_int(step.get("line"), f"{path}.line", minimum=1),
            "function": _trace_string(step.get("function"), f"{path}.function"),
            "locals": [],
            "stack": [],
            "arrays": [],
            "array_accesses": [],
        }
        for local_index, raw_local in enumerate(locals_value):
            local_path = f"{path}.locals[{local_index}]"
            local = _trace_object(raw_local, local_path)
            clean_step["locals"].append(
                {
                    "name": _trace_string(local.get("name"), f"{local_path}.name"),
                    "type": _trace_string(local.get("type"), f"{local_path}.type"),
                    "value": _trace_string(local.get("value"), f"{local_path}.value"),
                }
            )
        for frame_index, raw_frame in enumerate(stack_value):
            frame_path = f"{path}.stack[{frame_index}]"
            frame = _trace_object(raw_frame, frame_path)
            line = frame.get("line")
            clean_step["stack"].append(
                {
                    "function": _trace_string(
                        frame.get("function"), f"{frame_path}.function"
                    ),
                    "line": None
                    if line is None
                    else _trace_int(line, f"{frame_path}.line", minimum=1),
                }
            )
        for array_index, raw_array in enumerate(arrays_value):
            array_path = f"{path}.arrays[{array_index}]"
            array = _trace_object(raw_array, array_path)
            values = _trace_list(array.get("values"), f"{array_path}.values")
            clean_array: dict[str, Any] = {
                "name": _trace_string(array.get("name"), f"{array_path}.name"),
                "type": _trace_string(array.get("type"), f"{array_path}.type"),
                "values": [
                    _trace_scalar(item, f"{array_path}.values[{item_index}]")
                    for item_index, item in enumerate(values)
                ],
                "indexable": _trace_bool(
                    array.get("indexable"), f"{array_path}.indexable"
                ),
            }
            if "keys" in array:
                keys = _trace_list(array["keys"], f"{array_path}.keys")
                if len(keys) != len(values):
                    _trace_error(f"{array_path}.keys", "must be parallel to values.")
                clean_array["keys"] = [
                    _trace_scalar(item, f"{array_path}.keys[{item_index}]")
                    for item_index, item in enumerate(keys)
                ]
            clean_step["arrays"].append(clean_array)
        for access_index, raw_access in enumerate(accesses_value):
            access_path = f"{path}.array_accesses[{access_index}]"
            access = _trace_object(raw_access, access_path)
            clean_step["array_accesses"].append(
                {
                    "array": _trace_string(
                        access.get("array"), f"{access_path}.array"
                    ),
                    "index": _trace_int(access.get("index"), f"{access_path}.index"),
                    "expr": _trace_string(
                        access.get("expr"), f"{access_path}.expr"
                    ),
                }
            )
        normalized["steps"].append(clean_step)

    try:
        serialized = json.dumps(
            normalized, ensure_ascii=False, separators=(",", ":"), allow_nan=False
        )
    except (TypeError, ValueError) as exc:
        raise HTTPException(400, "Invalid trace snapshot: cannot serialize it as JSON.") from exc
    size = len(serialized.encode("utf-8"))
    if size > MAX_TRACE_BYTES:
        raise HTTPException(
            400,
            f"Trace snapshot is {size} bytes after normalization; maximum is {MAX_TRACE_BYTES} bytes.",
        )
    return normalized, serialized


def _normalize_tags(value: Any) -> list[str]:
    if value is None:
        return []
    if not isinstance(value, list):
        raise HTTPException(400, "tags must be a list of strings.")
    if len(value) > 5:
        raise HTTPException(400, "A post may have at most 5 tags.")
    tags: list[str] = []
    for index, raw_tag in enumerate(value):
        if not isinstance(raw_tag, str):
            raise HTTPException(400, f"tags[{index}] must be a string.")
        tag = raw_tag.strip().lower()
        if not TAG_RE.fullmatch(tag):
            raise HTTPException(
                400,
                f"tags[{index}] must be 1-24 lowercase letters, digits, or hyphens.",
            )
        if tag not in tags:
            tags.append(tag)
    return tags


def _award_badge(conn: Any, user_id: int, badge_key: str) -> bool:
    cur = conn.execute(
        "INSERT OR IGNORE INTO community_badges (user_id,badge_key) VALUES (?,?)",
        (user_id, badge_key),
    )
    return cur.rowcount == 1


def _check_rate_limit(
    conn: Any,
    *,
    table: str,
    owner_column: str,
    user_id: int,
    limit: int,
    window_seconds: int,
    noun: str,
) -> None:
    now = _now()
    cutoff = _format_datetime(now - timedelta(seconds=window_seconds))
    rows = conn.execute(
        f"SELECT created_at FROM {table} "
        f"WHERE {owner_column} = ? AND created_at >= ? ORDER BY created_at ASC",
        (user_id, cutoff),
    ).fetchall()
    if len(rows) < limit:
        return
    oldest = _parse_datetime(rows[0]["created_at"])
    retry_after = window_seconds
    if oldest is not None:
        retry_after = max(
            1,
            math.ceil((oldest + timedelta(seconds=window_seconds) - now).total_seconds()),
        )
    window_label = "hour" if window_seconds == 3600 else "24 hours"
    raise HTTPException(
        429,
        f"Rate limit exceeded: at most {limit} {noun} per {window_label}. "
        f"Try again in {retry_after} seconds.",
        headers={"Retry-After": str(retry_after)},
    )


def _target(target_type: str) -> tuple[str, str, str]:
    if target_type == "posts":
        return "post", "community_posts", "author_id"
    if target_type == "comments":
        return "comment", "community_comments", "author_id"
    raise HTTPException(404, "Unknown community target type.")


def _action_target(conn: Any, singular: str, table: str, target_id: int) -> Any:
    """Fetch a target for vote/report; comments also require a visible parent post."""
    if singular == "comment":
        return conn.execute(
            """
            SELECT c.id,c.author_id,c.status
            FROM community_comments c
            JOIN community_posts p ON p.id=c.post_id
            WHERE c.id=? AND p.status='visible'
            """,
            (target_id,),
        ).fetchone()
    return conn.execute(
        f"SELECT id,author_id,status FROM {table} WHERE id=?", (target_id,)
    ).fetchone()


def _authors(conn: Any, user_ids: set[int]) -> dict[int, dict[str, Any]]:
    if not user_ids:
        return {}
    placeholders = ",".join("?" for _ in user_ids)
    ids = sorted(user_ids)
    rows = conn.execute(
        f"SELECT id,username FROM users WHERE id IN ({placeholders})", ids
    ).fetchall()
    authors = {
        int(row["id"]): {"id": int(row["id"]), "username": row["username"], "badges": []}
        for row in rows
    }
    badge_rows = conn.execute(
        f"SELECT user_id,badge_key,awarded_at FROM community_badges "
        f"WHERE user_id IN ({placeholders}) ORDER BY user_id,awarded_at,badge_key",
        ids,
    ).fetchall()
    for row in badge_rows:
        author = authors.get(int(row["user_id"]))
        if author is not None and len(author["badges"]) < 3:
            author["badges"].append(
                {"badge_key": row["badge_key"], "awarded_at": row["awarded_at"]}
            )
    return authors


def _tags(conn: Any, post_ids: list[int]) -> dict[int, list[str]]:
    if not post_ids:
        return {}
    placeholders = ",".join("?" for _ in post_ids)
    rows = conn.execute(
        f"SELECT post_id,tag FROM community_tags WHERE post_id IN ({placeholders}) "
        "ORDER BY post_id,tag",
        post_ids,
    ).fetchall()
    result: dict[int, list[str]] = {post_id: [] for post_id in post_ids}
    for row in rows:
        result[int(row["post_id"])].append(row["tag"])
    return result


def _viewer_has_voted(conn: Any, user_id: int | None, target_type: str, target_id: int) -> bool:
    if user_id is None:
        return False
    return (
        conn.execute(
            "SELECT 1 FROM community_votes WHERE user_id=? AND target_type=? AND target_id=?",
            (user_id, target_type, target_id),
        ).fetchone()
        is not None
    )


def _comment_dict(
    conn: Any,
    row: Any,
    authors: dict[int, dict[str, Any]],
    accepted_comment_id: int | None,
    viewer_id: int | None,
) -> dict[str, Any]:
    comment_id = int(row["id"])
    author_id = int(row["author_id"])
    return {
        "id": comment_id,
        "post_id": int(row["post_id"]),
        "body_md": row["body_md"],
        "status": row["status"],
        "hidden": row["status"] != "visible",
        "hidden_reason": row["hidden_reason"],
        "hidden_at": row["hidden_at"],
        "score": int(row["score"]),
        "created_at": row["created_at"],
        "accepted": accepted_comment_id == comment_id,
        "author": authors[author_id],
        "viewer_has_voted": _viewer_has_voted(conn, viewer_id, "comment", comment_id),
        "is_author": viewer_id == author_id,
    }


def _load_post_detail(post_id: int, user: dict | None) -> dict[str, Any]:
    viewer_id = int(user["id"]) if user is not None else None
    with connection() as conn:
        row = conn.execute("SELECT * FROM community_posts WHERE id=?", (post_id,)).fetchone()
        if row is None:
            raise HTTPException(404, "Community post not found.")
        if row["status"] != "visible" and viewer_id != int(row["author_id"]):
            raise HTTPException(404, "Community post not found.")

        if viewer_id is None:
            comment_rows = conn.execute(
                "SELECT * FROM community_comments WHERE post_id=? AND status='visible' "
                "ORDER BY created_at,id",
                (post_id,),
            ).fetchall()
        else:
            comment_rows = conn.execute(
                "SELECT * FROM community_comments WHERE post_id=? "
                "AND (status='visible' OR author_id=?) ORDER BY created_at,id",
                (post_id, viewer_id),
            ).fetchall()

        author_ids = {int(row["author_id"])} | {int(item["author_id"]) for item in comment_rows}
        authors = _authors(conn, author_ids)
        post_tags = _tags(conn, [post_id]).get(post_id, [])
        accepted_id = row["accepted_comment_id"]
        comments = [
            _comment_dict(conn, item, authors, accepted_id, viewer_id)
            for item in comment_rows
        ]
        trace = json.loads(row["trace_json"]) if row["trace_json"] is not None else None
        post = {
            "id": int(row["id"]),
            "type": row["type"],
            "title": row["title"],
            "body_md": row["body_md"],
            "problem_id": row["problem_id"],
            "problem_title": row["problem_title"],
            "code": row["code"],
            "trace_json": trace,
            "trace_engine": row["trace_engine"],
            "trace_steps": row["trace_steps"],
            "trace_truncated": None
            if row["trace_truncated"] is None
            else bool(row["trace_truncated"]),
            "status": row["status"],
            "hidden": row["status"] != "visible",
            "hidden_reason": row["hidden_reason"],
            "hidden_at": row["hidden_at"],
            "accepted_comment_id": accepted_id,
            "score": int(row["score"]),
            "created_at": row["created_at"],
            "updated_at": row["updated_at"],
            "author": authors[int(row["author_id"])],
            "tags": post_tags,
        }
        viewer = {
            "authenticated": viewer_id is not None,
            "is_author": viewer_id == int(row["author_id"]),
            "is_admin": bool(user is not None and user["username_lower"] in auth.ADMINS),
            "has_voted": _viewer_has_voted(conn, viewer_id, "post", post_id),
        }
    return {"post": post, "comments": comments, "viewer": viewer}


@router.get("/api/community/posts")
def list_posts(
    problem_id: str | None = None,
    tag: str | None = None,
    sort: str = "new",
    unanswered: bool = False,
    page: int = 1,
    page_size: int = 20,
):
    if sort not in {"new", "top"}:
        raise HTTPException(400, "sort must be 'new' or 'top'.")
    if page < 1:
        raise HTTPException(400, "page must be at least 1.")
    if page_size < 1:
        raise HTTPException(400, "page_size must be at least 1.")
    page_size = min(page_size, MAX_PAGE_SIZE)
    if problem_id is not None:
        problem_id = _required_text(problem_id, "problem_id", 100)
    if tag is not None:
        tag = tag.strip().lower()
        if not TAG_RE.fullmatch(tag):
            raise HTTPException(400, "tag must be 1-24 lowercase letters, digits, or hyphens.")

    clauses = ["p.status = 'visible'"]
    params: list[Any] = []
    if problem_id is not None:
        clauses.append("p.problem_id = ?")
        params.append(problem_id)
    if tag is not None:
        clauses.append(
            "EXISTS (SELECT 1 FROM community_tags filter_tag "
            "WHERE filter_tag.post_id=p.id AND filter_tag.tag=?)"
        )
        params.append(tag)
    if unanswered:
        clauses.append("p.accepted_comment_id IS NULL")
    where = " AND ".join(clauses)
    order = (
        "p.score DESC,p.created_at DESC,p.id DESC"
        if sort == "top"
        else "p.created_at DESC,p.id DESC"
    )
    offset = (page - 1) * page_size
    if offset > SQLITE_INT_MAX:
        raise HTTPException(400, "page is too large.")
    with connection() as conn:
        total = int(
            conn.execute(f"SELECT COUNT(*) FROM community_posts p WHERE {where}", params).fetchone()[0]
        )
        rows = conn.execute(
            f"""
            SELECT p.id,p.author_id,p.type,p.title,p.problem_id,p.problem_title,
                   p.trace_json IS NOT NULL AS has_trace,
                   (p.code IS NOT NULL AND p.code <> '') AS has_code,
                   p.accepted_comment_id,p.score,p.created_at,p.updated_at,
                   (SELECT COUNT(*) FROM community_comments c
                    WHERE c.post_id=p.id AND c.status='visible') AS comment_count
            FROM community_posts p
            WHERE {where}
            ORDER BY {order}
            LIMIT ? OFFSET ?
            """,
            [*params, page_size, offset],
        ).fetchall()
        post_ids = [int(row["id"]) for row in rows]
        authors = _authors(conn, {int(row["author_id"]) for row in rows})
        tags_by_post = _tags(conn, post_ids)
        items = [
            {
                "id": int(row["id"]),
                "type": row["type"],
                "title": row["title"],
                "problem_id": row["problem_id"],
                "problem_title": row["problem_title"],
                "has_trace": bool(row["has_trace"]),
                "has_code": bool(row["has_code"]),
                "comment_count": int(row["comment_count"]),
                "score": int(row["score"]),
                "accepted": row["accepted_comment_id"] is not None,
                "created_at": row["created_at"],
                "updated_at": row["updated_at"],
                "author": authors[int(row["author_id"])],
                "tags": tags_by_post.get(int(row["id"]), []),
            }
            for row in rows
        ]
    return {
        "items": items,
        "page": page,
        "page_size": page_size,
        "total": total,
        "has_more": offset + len(items) < total,
    }


@router.get("/api/community/posts/{post_id}")
def get_post(post_id: int, response: Response, user: dict | None = Depends(auth.optional_user)):
    response.headers["Cache-Control"] = "no-store"
    return _load_post_detail(_db_id(post_id, "Community post"), user)


@router.post("/api/community/posts", status_code=201)
def create_post(payload: PostIn, user: dict = Depends(auth.require_user)):
    title = _required_text(payload.title, "title", 150).strip()
    body_md = _required_text(payload.body_md, "body_md", 10_000)
    if payload.type != "question":
        raise HTTPException(400, "Only post type 'question' is supported.")
    problem_id = _optional_text(payload.problem_id, "problem_id", 100)
    problem_title = _optional_text(payload.problem_title, "problem_title", 150)
    code = _optional_text(payload.code, "code", 20_000)
    if code == "":
        code = None
    tags = _normalize_tags(payload.tags)

    trace_serialized: str | None = None
    trace_steps: int | None = None
    trace_truncated: bool | None = None
    if payload.trace_json is not None:
        normalized_trace, trace_serialized = normalize_trace(payload.trace_json)
        trace_steps = len(normalized_trace["steps"])
        trace_truncated = normalized_trace["truncated"]
    trace_engine = _optional_text(payload.trace_engine, "trace_engine", 64)
    if trace_engine == "":
        trace_engine = None
    if trace_serialized is None and trace_engine is not None:
        raise HTTPException(400, "trace_engine requires trace_json.")

    now = _format_datetime(_now())
    with _write_transaction() as conn:
        _check_rate_limit(
            conn,
            table="community_posts",
            owner_column="author_id",
            user_id=int(user["id"]),
            limit=POSTS_PER_HOUR,
            window_seconds=3600,
            noun="posts",
        )
        cur = conn.execute(
            """
            INSERT INTO community_posts (
                author_id,type,title,body_md,problem_id,problem_title,code,
                trace_json,trace_engine,trace_steps,trace_truncated,created_at,updated_at
            ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)
            """,
            (
                int(user["id"]),
                "question",
                title,
                body_md,
                problem_id,
                problem_title,
                code,
                trace_serialized,
                trace_engine,
                trace_steps,
                None if trace_truncated is None else int(trace_truncated),
                now,
                now,
            ),
        )
        post_id = int(cur.lastrowid)
        conn.executemany(
            "INSERT INTO community_tags (post_id,tag) VALUES (?,?)",
            [(post_id, tag) for tag in tags],
        )
        _award_badge(conn, int(user["id"]), "first_post")
        if trace_serialized is not None:
            _award_badge(conn, int(user["id"]), "trace_sharer")
    return _load_post_detail(post_id, user)


@router.post("/api/community/posts/{post_id}/comments", status_code=201)
def create_comment(
    post_id: int, payload: CommentIn, user: dict = Depends(auth.require_user)
):
    post_id = _db_id(post_id, "Community post")
    body_md = _required_text(payload.body_md, "body_md", 3000)
    with _write_transaction() as conn:
        post = conn.execute(
            "SELECT id,status FROM community_posts WHERE id=?", (post_id,)
        ).fetchone()
        if post is None or post["status"] != "visible":
            raise HTTPException(404, "Community post not found or not accepting comments.")
        _check_rate_limit(
            conn,
            table="community_comments",
            owner_column="author_id",
            user_id=int(user["id"]),
            limit=COMMENTS_PER_HOUR,
            window_seconds=3600,
            noun="comments",
        )
        cur = conn.execute(
            "INSERT INTO community_comments (post_id,author_id,body_md,created_at) VALUES (?,?,?,?)",
            (post_id, int(user["id"]), body_md, _format_datetime(_now())),
        )
        comment_id = int(cur.lastrowid)
        _award_badge(conn, int(user["id"]), "first_comment")
        row = conn.execute(
            "SELECT * FROM community_comments WHERE id=?", (comment_id,)
        ).fetchone()
        authors = _authors(conn, {int(row["author_id"])})
        comment = _comment_dict(conn, row, authors, None, int(user["id"]))
    return {"comment": comment}


@router.post("/api/community/posts/{post_id}/accept/{comment_id}")
def accept_comment(post_id: int, comment_id: int, user: dict = Depends(auth.require_user)):
    post_id = _db_id(post_id, "Community post")
    comment_id = _db_id(comment_id, "Community comment")
    with _write_transaction() as conn:
        post = conn.execute(
            "SELECT id,author_id,status FROM community_posts WHERE id=?", (post_id,)
        ).fetchone()
        if post is None:
            raise HTTPException(404, "Community post not found.")
        if int(post["author_id"]) != int(user["id"]):
            raise HTTPException(403, "Only the post author can accept a comment.")
        if post["status"] != "visible":
            raise HTTPException(400, "Only a visible post can accept a comment.")
        comment = conn.execute(
            "SELECT id,post_id,author_id,status FROM community_comments WHERE id=?",
            (comment_id,),
        ).fetchone()
        if comment is None or int(comment["post_id"]) != post_id:
            raise HTTPException(404, "Comment not found for this post.")
        if comment["status"] != "visible":
            raise HTTPException(400, "Only a visible comment can be accepted.")
        conn.execute(
            "UPDATE community_posts SET accepted_comment_id=?,updated_at=? WHERE id=?",
            (comment_id, _format_datetime(_now()), post_id),
        )
        _award_badge(conn, int(comment["author_id"]), "accepted_answer")
    return {"post_id": post_id, "accepted_comment_id": comment_id}


@router.post("/api/community/{target_type}/{target_id}/vote")
def vote(target_type: str, target_id: int, user: dict = Depends(auth.require_user)):
    singular, table, _ = _target(target_type)
    target_id = _db_id(target_id, f"Community {singular}")
    with _write_transaction() as conn:
        row = _action_target(conn, singular, table, target_id)
        if row is None:
            raise HTTPException(404, f"Community {singular} not found.")
        if int(row["author_id"]) == int(user["id"]):
            raise HTTPException(400, f"You cannot vote on your own {singular}.")
        if row["status"] != "visible":
            raise HTTPException(404, f"Community {singular} not found.")
        existing = conn.execute(
            "SELECT 1 FROM community_votes WHERE user_id=? AND target_type=? AND target_id=?",
            (int(user["id"]), singular, target_id),
        ).fetchone()
        if existing is None:
            conn.execute(
                "INSERT INTO community_votes (user_id,target_type,target_id,created_at) VALUES (?,?,?,?)",
                (int(user["id"]), singular, target_id, _format_datetime(_now())),
            )
            voted = True
        else:
            conn.execute(
                "DELETE FROM community_votes WHERE user_id=? AND target_type=? AND target_id=?",
                (int(user["id"]), singular, target_id),
            )
            voted = False
        score = int(
            conn.execute(
                "SELECT COUNT(*) FROM community_votes WHERE target_type=? AND target_id=?",
                (singular, target_id),
            ).fetchone()[0]
        )
        conn.execute(f"UPDATE {table} SET score=? WHERE id=?", (score, target_id))
        if singular == "post" and voted and score >= 5:
            _award_badge(conn, int(row["author_id"]), "well_received")
    return {"voted": voted, "score": score}


@router.post("/api/community/{target_type}/{target_id}/report")
def report(
    target_type: str,
    target_id: int,
    payload: ReportIn,
    user: dict = Depends(auth.require_user),
):
    singular, table, _ = _target(target_type)
    target_id = _db_id(target_id, f"Community {singular}")
    reason = payload.reason
    if not isinstance(reason, str) or reason not in REPORT_REASONS:
        allowed = ", ".join(sorted(REPORT_REASONS))
        raise HTTPException(400, f"reason must be one of: {allowed}.")

    with _write_transaction() as conn:
        row = _action_target(conn, singular, table, target_id)
        if row is None:
            raise HTTPException(404, f"Community {singular} not found.")
        if int(row["author_id"]) == int(user["id"]):
            raise HTTPException(403, f"You cannot report your own {singular}.")
        if row["status"] != "visible":
            raise HTTPException(404, f"Community {singular} not found.")

        reporter = conn.execute(
            "SELECT created_at FROM users WHERE id=?", (int(user["id"]),)
        ).fetchone()
        created_at = _parse_datetime(reporter["created_at"] if reporter is not None else None)
        if created_at is None:
            raise HTTPException(403, "Your account age cannot be verified for reporting.")
        age = _now() - created_at
        if age < timedelta(hours=REPORTER_MIN_AGE_HOURS):
            raise HTTPException(
                403,
                f"Accounts must be at least {REPORTER_MIN_AGE_HOURS} hours old to report content.",
            )
        duplicate = conn.execute(
            "SELECT 1 FROM community_reports WHERE reporter_id=? AND target_type=? AND target_id=?",
            (int(user["id"]), singular, target_id),
        ).fetchone()
        if duplicate is not None:
            raise HTTPException(409, "You have already reported this content.")
        _check_rate_limit(
            conn,
            table="community_reports",
            owner_column="reporter_id",
            user_id=int(user["id"]),
            limit=REPORTS_PER_DAY,
            window_seconds=86400,
            noun="reports",
        )
        conn.execute(
            "INSERT INTO community_reports (reporter_id,target_type,target_id,reason,created_at) "
            "VALUES (?,?,?,?,?)",
            (int(user["id"]), singular, target_id, reason, _format_datetime(_now())),
        )
        cutoff = _format_datetime(_now() - timedelta(hours=REPORTER_MIN_AGE_HOURS))
        report_count = int(
            conn.execute(
                """
                SELECT COUNT(DISTINCT r.reporter_id)
                FROM community_reports r
                JOIN users u ON u.id=r.reporter_id
                WHERE r.target_type=? AND r.target_id=?
                  AND r.reporter_id<>? AND u.created_at<=?
                """,
                (singular, target_id, int(row["author_id"]), cutoff),
            ).fetchone()[0]
        )
        hidden = False
        if report_count >= REPORT_THRESHOLD:
            hidden_reason = f"Auto-hidden after {report_count} eligible community reports."
            hidden_at = _format_datetime(_now())
            if singular == "post":
                conn.execute(
                    "UPDATE community_posts SET status='hidden',hidden_reason=?,hidden_at=?,updated_at=? "
                    "WHERE id=? AND status='visible'",
                    (hidden_reason, hidden_at, hidden_at, target_id),
                )
            else:
                conn.execute(
                    "UPDATE community_comments SET status='hidden',hidden_reason=?,hidden_at=? "
                    "WHERE id=? AND status='visible'",
                    (hidden_reason, hidden_at, target_id),
                )
                conn.execute(
                    "UPDATE community_posts SET accepted_comment_id=NULL,updated_at=? "
                    "WHERE accepted_comment_id=?",
                    (hidden_at, target_id),
                )
            hidden = True
            logger.warning(
                "community auto-hide target_type=%s target_id=%s reports=%d threshold=%d reason=%r",
                singular,
                target_id,
                report_count,
                REPORT_THRESHOLD,
                hidden_reason,
            )
    return {
        "reported": True,
        "target_type": singular,
        "target_id": target_id,
        "report_count": report_count,
        "hidden": hidden,
    }


@router.delete("/api/community/{target_type}/{target_id}")
def soft_delete(target_type: str, target_id: int, user: dict = Depends(auth.require_user)):
    singular, table, _ = _target(target_type)
    target_id = _db_id(target_id, f"Community {singular}")
    with _write_transaction() as conn:
        row = conn.execute(
            f"SELECT id,author_id,status FROM {table} WHERE id=?", (target_id,)
        ).fetchone()
        if row is None:
            raise HTTPException(404, f"Community {singular} not found.")
        if int(row["author_id"]) != int(user["id"]):
            if row["status"] != "visible":
                raise HTTPException(404, f"Community {singular} not found.")
            raise HTTPException(403, f"Only the author can delete this {singular}.")
        if row["status"] != "deleted":
            now = _format_datetime(_now())
            if singular == "post":
                conn.execute(
                    "UPDATE community_posts SET status='deleted',hidden_reason=?,hidden_at=?,updated_at=? "
                    "WHERE id=?",
                    ("Deleted by author.", now, now, target_id),
                )
            else:
                conn.execute(
                    "UPDATE community_comments SET status='deleted',hidden_reason=?,hidden_at=? WHERE id=?",
                    ("Deleted by author.", now, target_id),
                )
                conn.execute(
                    "UPDATE community_posts SET accepted_comment_id=NULL,updated_at=? "
                    "WHERE accepted_comment_id=?",
                    (now, target_id),
                )
    return {"ok": True, "status": "deleted"}


@router.post("/api/community/admin/{target_type}/{target_id}/restore")
def restore(target_type: str, target_id: int, admin: dict = Depends(auth.require_admin)):
    singular, table, _ = _target(target_type)
    target_id = _db_id(target_id, f"Community {singular}")
    with _write_transaction() as conn:
        row = conn.execute(
            f"SELECT id,status,hidden_reason FROM {table} WHERE id=?", (target_id,)
        ).fetchone()
        if row is None:
            raise HTTPException(404, f"Community {singular} not found.")
        if row["status"] == "deleted":
            raise HTTPException(409, "Author-deleted content cannot be restored by an admin.")
        restored = row["status"] == "hidden"
        if restored:
            now = _format_datetime(_now())
            if singular == "post":
                conn.execute(
                    "UPDATE community_posts SET status='visible',hidden_reason=NULL,hidden_at=NULL,updated_at=? "
                    "WHERE id=?",
                    (now, target_id),
                )
            else:
                conn.execute(
                    "UPDATE community_comments SET status='visible',hidden_reason=NULL,hidden_at=NULL WHERE id=?",
                    (target_id,),
                )
            # Dismiss the reports that caused the hide so the escape hatch holds:
            # a single new report must not immediately re-hide restored content.
            conn.execute(
                "DELETE FROM community_reports WHERE target_type=? AND target_id=?",
                (singular, target_id),
            )
            logger.warning(
                "community admin restore admin_id=%s target_type=%s target_id=%s previous_reason=%r",
                int(admin["id"]),
                singular,
                target_id,
                row["hidden_reason"],
            )
    return {"ok": True, "status": "visible", "restored": restored}


@router.get("/api/community/me/badges")
def my_badges(response: Response, user: dict = Depends(auth.require_user)):
    response.headers["Cache-Control"] = "no-store"
    with connection() as conn:
        rows = conn.execute(
            "SELECT badge_key,awarded_at FROM community_badges WHERE user_id=? "
            "ORDER BY awarded_at,badge_key",
            (int(user["id"]),),
        ).fetchall()
    return {"badges": [dict(row) for row in rows]}
