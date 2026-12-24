"""Username/password authentication backed by stdlib hashing and SQLite sessions."""
from __future__ import annotations

import base64
import hashlib
import hmac
import math
import os
import re
import secrets
import sqlite3
import threading
import time
from collections import deque
from contextlib import nullcontext
from datetime import datetime, timedelta, timezone

from fastapi import Depends, HTTPException, Request

from .db import connection


def _env_flag(name: str, default: bool = False) -> bool:
    value = os.environ.get(name)
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


COOKIE_NAME = os.environ.get("CPJUDGE_COOKIE_NAME", "cpjudge_session")
SESSION_DAYS = int(os.environ.get("CPJUDGE_SESSION_DAYS", "30"))
COOKIE_SECURE = _env_flag("CPJUDGE_COOKIE_SECURE")
TRUST_PROXY = _env_flag("CPJUDGE_TRUST_PROXY")
ADMINS = {
    username.strip().lower()
    for username in os.environ.get("CPJUDGE_ADMINS", "").split(",")
    if username.strip()
}

_SCRYPT_N = 2**14
_SCRYPT_R = 8
_SCRYPT_P = 1
_SALT_BYTES = 16
_DIGEST_BYTES = 32
RECOVERY_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
_RECOVERY_CODE_LENGTH = 16
_USERNAME_PATTERN = re.compile(r"^[A-Za-z0-9_]+$")
_RESERVED_USERNAMES = {
    "admin",
    "administrator",
    "root",
    "system",
    "support",
    "api",
    "null",
    "undefined",
    "leaderboard",
    "login",
    "register",
    "me",
    "user",
}
_SESSION_REFRESH_AFTER = timedelta(hours=24)


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(_SALT_BYTES)
    digest = hashlib.scrypt(
        password.encode("utf-8"),
        salt=salt,
        n=_SCRYPT_N,
        r=_SCRYPT_R,
        p=_SCRYPT_P,
        dklen=_DIGEST_BYTES,
    )
    salt_b64 = base64.b64encode(salt).decode("ascii")
    digest_b64 = base64.b64encode(digest).decode("ascii")
    return f"scrypt${_SCRYPT_N}${_SCRYPT_R}${_SCRYPT_P}${salt_b64}${digest_b64}"


def verify_password(password: str, stored: str) -> bool:
    """Verify a password, treating every malformed stored value as a mismatch."""
    try:
        algorithm, n, r, p, salt_b64, digest_b64 = stored.split("$")
        if algorithm != "scrypt":
            return False
        salt = base64.b64decode(salt_b64, validate=True)
        expected = base64.b64decode(digest_b64, validate=True)
        if len(salt) != _SALT_BYTES or len(expected) != _DIGEST_BYTES:
            return False
        n_value, r_value, p_value = int(n), int(r), int(p)
        if n_value < 2 or n_value > 2**20 or n_value & (n_value - 1):
            return False
        if r_value <= 0 or p_value <= 0 or r_value > 32 or p_value > 16:
            return False
        actual = hashlib.scrypt(
            password.encode("utf-8"),
            salt=salt,
            n=n_value,
            r=r_value,
            p=p_value,
            dklen=len(expected),
        )
        return hmac.compare_digest(actual, expected)
    except (AttributeError, TypeError, ValueError, OverflowError, MemoryError):
        return False


def validate_username(username: str) -> str | None:
    if not 3 <= len(username) <= 20:
        return "Username must be between 3 and 20 characters."
    if not _USERNAME_PATTERN.fullmatch(username):
        return "Username may contain only letters, numbers, and underscores."
    if username.lower() in _RESERVED_USERNAMES:
        return "That username is reserved."
    return None


def validate_password(password: str) -> str | None:
    if not 8 <= len(password) <= 128:
        return "Password must be between 8 and 128 characters."
    if not any(char.isalpha() for char in password) or not any(
        char.isdigit() for char in password
    ):
        return "Password must contain at least one letter and one digit."
    return None


def normalize_recovery_code(recovery_code: str) -> str:
    return "".join(char for char in recovery_code.upper() if char.isalnum())


def hash_recovery_code(recovery_code: str) -> str:
    normalized = normalize_recovery_code(recovery_code)
    return hashlib.sha256(normalized.encode("utf-8")).hexdigest()


def generate_recovery_code() -> str:
    normalized = "".join(
        secrets.choice(RECOVERY_CODE_ALPHABET) for _ in range(_RECOVERY_CODE_LENGTH)
    )
    return "-".join(normalized[index:index + 4] for index in range(0, _RECOVERY_CODE_LENGTH, 4))


def verify_recovery_code(recovery_code: str, stored_hash: str | None) -> bool:
    if not stored_hash:
        return False
    return hmac.compare_digest(hash_recovery_code(recovery_code), stored_hash)


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _format_datetime(value: datetime) -> str:
    return value.astimezone(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")


def _parse_datetime(value: str) -> datetime | None:
    try:
        parsed = datetime.fromisoformat(value)
    except (TypeError, ValueError):
        return None
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed.astimezone(timezone.utc)


def _token_hash(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def create_session(
    user_id: int, conn: sqlite3.Connection | None = None
) -> tuple[str, str]:
    token = secrets.token_urlsafe(32)
    expires_at = _format_datetime(_utcnow() + timedelta(days=SESSION_DAYS))
    # An existing connection lets registration commit its user and first
    # session atomically; standalone callers still get their own transaction.
    with (connection() if conn is None else nullcontext(conn)) as session_conn:
        session_conn.execute(
            "INSERT INTO sessions (token_hash,user_id,expires_at) VALUES (?,?,?)",
            (_token_hash(token), user_id, expires_at),
        )
    return token, expires_at


def get_session_user(token: str, request: Request | None = None) -> dict | None:
    if not token:
        return None
    token_hash = _token_hash(token)
    with connection() as conn:
        row = conn.execute(
            """
            SELECT users.id,users.username,users.username_lower,users.created_at,
                   sessions.expires_at,sessions.last_seen_at
            FROM sessions
            JOIN users ON users.id = sessions.user_id
            WHERE sessions.token_hash = ?
            """,
            (token_hash,),
        ).fetchone()
        if row is None:
            return None

        now = _utcnow()
        expires_at = _parse_datetime(row["expires_at"])
        if expires_at is None or expires_at <= now:
            conn.execute("DELETE FROM sessions WHERE token_hash = ?", (token_hash,))
            return None

        last_seen_at = _parse_datetime(row["last_seen_at"])
        if last_seen_at is None or now - last_seen_at >= _SESSION_REFRESH_AFTER:
            conn.execute(
                """
                UPDATE sessions
                SET last_seen_at = ?, expires_at = ?
                WHERE token_hash = ?
                """,
                (
                    _format_datetime(now),
                    _format_datetime(now + timedelta(days=SESSION_DAYS)),
                    token_hash,
                ),
            )
            if request is not None:
                request.state.session_refresh_token = token
        return {
            "id": row["id"],
            "username": row["username"],
            "username_lower": row["username_lower"],
            "created_at": row["created_at"],
        }


def delete_session(token: str) -> None:
    if not token:
        return
    with connection() as conn:
        conn.execute("DELETE FROM sessions WHERE token_hash = ?", (_token_hash(token),))


def purge_expired_sessions() -> None:
    with connection() as conn:
        conn.execute("DELETE FROM sessions WHERE expires_at <= ?", (_format_datetime(_utcnow()),))


def delete_user_sessions(user_id: int) -> None:
    with connection() as conn:
        conn.execute("DELETE FROM sessions WHERE user_id = ?", (user_id,))


def client_ip(request: Request) -> str:
    peer = request.client.host if request.client else "unknown"
    if TRUST_PROXY or peer in {"127.0.0.1", "::1"}:
        connecting_ip = request.headers.get("CF-Connecting-IP")
        if connecting_ip and connecting_ip.strip():
            return connecting_ip.strip()
        forwarded_for = request.headers.get("X-Forwarded-For")
        if forwarded_for:
            # A trusted proxy appends the real peer, so a client cannot spoof
            # this final entry by supplying its own X-Forwarded-For header.
            last_ip = forwarded_for.split(",")[-1].strip()
            if last_ip:
                return last_ip
    return peer


class LoginRateLimiter:
    """Thread-safe sliding-window limits per IP/username pair and per IP."""

    def __init__(
        self,
        username_limit: int = 10,
        ip_limit: int = 30,
        window_seconds: float = 300,
    ):
        self.username_limit = username_limit
        self.ip_limit = ip_limit
        self.window_seconds = window_seconds
        self._pair_attempts: dict[tuple[str, str], deque[float]] = {}
        self._ip_attempts: dict[str, deque[float]] = {}
        self._lock = threading.Lock()
        self._last_cleanup = time.monotonic()

    @staticmethod
    def _prune(attempts: deque[float], cutoff: float) -> None:
        while attempts and attempts[0] <= cutoff:
            attempts.popleft()

    def _evict_stale(self, now: float) -> None:
        if now - self._last_cleanup < self.window_seconds:
            return
        cutoff = now - self.window_seconds
        for attempts_by_key in (self._pair_attempts, self._ip_attempts):
            for key in list(attempts_by_key):
                attempts = attempts_by_key[key]
                self._prune(attempts, cutoff)
                if not attempts:
                    del attempts_by_key[key]
        self._last_cleanup = now

    def check(self, ip: str, username: str) -> int | None:
        """Record an allowed attempt, or return its Retry-After seconds."""
        pair = (ip, username.lower())
        with self._lock:
            now = time.monotonic()
            self._evict_stale(now)
            cutoff = now - self.window_seconds
            pair_attempts = self._pair_attempts.get(pair)
            ip_attempts = self._ip_attempts.get(ip)
            if pair_attempts is not None:
                self._prune(pair_attempts, cutoff)
            if ip_attempts is not None:
                self._prune(ip_attempts, cutoff)

            retry_after = 0.0
            if pair_attempts is not None and len(pair_attempts) >= self.username_limit:
                retry_after = max(retry_after, self.window_seconds - (now - pair_attempts[0]))
            if ip_attempts is not None and len(ip_attempts) >= self.ip_limit:
                retry_after = max(retry_after, self.window_seconds - (now - ip_attempts[0]))
            if retry_after > 0:
                return max(1, math.ceil(retry_after))

            if pair_attempts is None:
                pair_attempts = deque()
                self._pair_attempts[pair] = pair_attempts
            if ip_attempts is None:
                ip_attempts = deque()
                self._ip_attempts[ip] = ip_attempts
            pair_attempts.append(now)
            ip_attempts.append(now)
            return None

    def reset(self) -> None:
        with self._lock:
            self._pair_attempts.clear()
            self._ip_attempts.clear()
            self._last_cleanup = time.monotonic()


login_rate_limiter = LoginRateLimiter()


def optional_user(request: Request) -> dict | None:
    token = request.cookies.get(COOKIE_NAME)
    if not token:
        return None
    return get_session_user(token, request)


def require_user(request: Request) -> dict:
    user = optional_user(request)
    if user is None:
        raise HTTPException(401, "Not signed in")
    return user


def require_admin(user: dict = Depends(require_user)) -> dict:
    if user["username_lower"] not in ADMINS:
        raise HTTPException(403, "Admin access required")
    return user


# Unknown logins perform the same scrypt work as known logins, avoiding a
# response-time signal that reveals whether the username exists.
DUMMY_PASSWORD_HASH = hash_password(secrets.token_urlsafe(32))
