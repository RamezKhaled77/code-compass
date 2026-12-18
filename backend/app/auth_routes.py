"""HTTP routes for authentication and user administration."""
from __future__ import annotations

import sqlite3

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel

from . import auth
from .auth import login_rate_limiter
from .db import connection

router = APIRouter()


class CredentialsIn(BaseModel):
    username: str
    password: str


class RecoveryIn(BaseModel):
    username: str
    recovery_code: str
    password: str


class PasswordResetIn(BaseModel):
    password: str


def _public_user(user: dict) -> dict:
    return {
        "id": user["id"],
        "username": user["username"],
        "created_at": user["created_at"],
    }


def _set_session_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        auth.COOKIE_NAME,
        token,
        max_age=auth.SESSION_DAYS * 86400,
        httponly=True,
        samesite="lax",
        secure=auth.COOKIE_SECURE,
        path="/",
    )


def _check_rate_limit(request: Request, username: str) -> None:
    retry_after = login_rate_limiter.check(auth.client_ip(request), username)
    if retry_after is not None:
        raise HTTPException(
            429,
            f"Too many attempts. Try again in {retry_after} seconds.",
            headers={"Retry-After": str(retry_after)},
        )


@router.post("/api/auth/register", status_code=201)
def register(payload: CredentialsIn, request: Request, response: Response):
    _check_rate_limit(request, payload.username)
    username_error = auth.validate_username(payload.username)
    if username_error:
        raise HTTPException(400, username_error)
    password_error = auth.validate_password(payload.password)
    if password_error:
        raise HTTPException(400, password_error)

    username_lower = payload.username.lower()
    password_hash = auth.hash_password(payload.password)
    recovery_code = auth.generate_recovery_code()
    recovery_code_hash = auth.hash_recovery_code(recovery_code)
    with connection() as conn:
        try:
            cur = conn.execute(
                "INSERT INTO users "
                "(username,username_lower,password_hash,recovery_code_hash) VALUES (?,?,?,?)",
                (payload.username, username_lower, password_hash, recovery_code_hash),
            )
        except sqlite3.IntegrityError as exc:
            raise HTTPException(409, "That username is taken.") from exc
        user_id = int(cur.lastrowid)
        row = conn.execute(
            "SELECT id,username,created_at FROM users WHERE id = ?",
            (user_id,),
        ).fetchone()
        token, _ = auth.create_session(user_id, conn=conn)

    user = dict(row)
    _set_session_cookie(response, token)
    return {"user": user, "recovery_code": recovery_code}


@router.post("/api/auth/login")
def login(payload: CredentialsIn, request: Request, response: Response):
    _check_rate_limit(request, payload.username)
    auth.purge_expired_sessions()
    with connection() as conn:
        row = conn.execute(
            "SELECT id,username,username_lower,password_hash,created_at "
            "FROM users WHERE username_lower = ?",
            (payload.username.lower(),),
        ).fetchone()
    user = dict(row) if row is not None else None

    stored = user["password_hash"] if user is not None else auth.DUMMY_PASSWORD_HASH
    # Bound attacker-controlled hashing work even though registration already
    # enforces this limit; the request body cap alone still permits large inputs.
    password = payload.password[:128]
    password_ok = auth.verify_password(password, stored)
    if user is None or len(payload.password) > 128 or not password_ok:
        raise HTTPException(401, "Invalid username or password.")

    token, _ = auth.create_session(user["id"])
    _set_session_cookie(response, token)
    return {"user": _public_user(user)}


@router.post("/api/auth/recover")
def recover(payload: RecoveryIn, request: Request, response: Response):
    _check_rate_limit(request, payload.username)
    password_error = auth.validate_password(payload.password)
    if password_error:
        raise HTTPException(400, password_error)

    with connection() as conn:
        row = conn.execute(
            "SELECT id,username,created_at,recovery_code_hash "
            "FROM users WHERE username_lower = ?",
            (payload.username.lower(),),
        ).fetchone()
    user = dict(row) if row is not None else None
    stored_hash = user["recovery_code_hash"] if user is not None else None
    if not auth.verify_recovery_code(payload.recovery_code, stored_hash):
        raise HTTPException(401, "Invalid username or recovery code.")

    password_hash = auth.hash_password(payload.password)
    with connection() as conn:
        conn.execute(
            "UPDATE users SET password_hash = ? WHERE id = ?",
            (password_hash, user["id"]),
        )
        conn.execute("DELETE FROM sessions WHERE user_id = ?", (user["id"],))
        # Recovery codes are long-term credentials, so successful use does not
        # rotate or clear recovery_code_hash.

    token, _ = auth.create_session(user["id"])
    _set_session_cookie(response, token)
    return {"user": _public_user(user)}


@router.post("/api/auth/logout")
def logout(request: Request, response: Response):
    token = request.cookies.get(auth.COOKIE_NAME)
    if token:
        auth.delete_session(token)
    response.delete_cookie(
        auth.COOKIE_NAME,
        path="/",
        samesite="lax",
        secure=auth.COOKIE_SECURE,
    )
    return {"ok": True}


@router.get("/api/auth/me")
def me(user: dict = Depends(auth.require_user)):
    return {"user": _public_user(user)}


@router.get("/api/admin/users")
def list_users(_admin: dict = Depends(auth.require_admin)):
    with connection() as conn:
        rows = conn.execute(
            "SELECT id,username,created_at FROM users ORDER BY id"
        ).fetchall()
    return {"users": [dict(row) for row in rows]}


@router.post("/api/admin/users/{username}/reset-password")
def reset_password(
    username: str,
    payload: PasswordResetIn,
    _admin: dict = Depends(auth.require_admin),
):
    password_error = auth.validate_password(payload.password)
    if password_error:
        raise HTTPException(400, password_error)
    password_hash = auth.hash_password(payload.password)
    with connection() as conn:
        user = conn.execute(
            "SELECT id FROM users WHERE username_lower = ?", (username.lower(),)
        ).fetchone()
        if user is None:
            raise HTTPException(404, "Unknown user")
        conn.execute(
            "UPDATE users SET password_hash = ? WHERE id = ?",
            (password_hash, user["id"]),
        )
        conn.execute("DELETE FROM sessions WHERE user_id = ?", (user["id"],))
    return {"ok": True}


@router.delete("/api/admin/users/{username}")
def delete_user(username: str, _admin: dict = Depends(auth.require_admin)):
    with connection() as conn:
        cur = conn.execute(
            "DELETE FROM users WHERE username_lower = ?", (username.lower(),)
        )
        if cur.rowcount == 0:
            raise HTTPException(404, "Unknown user")
    return {"ok": True}
