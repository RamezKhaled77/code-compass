"""Authentication, session, admin, and submission-ownership tests."""
import hashlib
import sqlite3

import pytest
from fastapi import Request

import helpers
from app import auth, auth_routes, db
from app import problems as store
from app.sandbox import RunResult


@pytest.fixture(autouse=True)
def isolate_auth_state(client):
    client.cookies.clear()
    auth.login_rate_limiter.reset()
    auth_routes.login_rate_limiter.reset()
    yield
    client.cookies.clear()
    auth.login_rate_limiter.reset()
    auth_routes.login_rate_limiter.reset()


def _register(client, username, password="Password123"):
    return client.post(
        "/api/auth/register", json={"username": username, "password": password}
    )


def _patch_judge(monkeypatch):
    import app.main as main_mod

    monkeypatch.setattr(main_mod, "compile_cpp", lambda ws: (True, ""))
    monkeypatch.setattr(
        main_mod,
        "run_binary",
        lambda *args, **kwargs: RunResult(0, "1\n", "", False, False),
    )


def _submission(problem_id):
    with db.connection() as conn:
        return conn.execute(
            "SELECT * FROM submissions WHERE problem_id = ?", (problem_id,)
        ).fetchone()


def _request_from(peer, *, forwarded=None, connecting_ip=None):
    headers = []
    if connecting_ip is not None:
        headers.append((b"cf-connecting-ip", connecting_ip.encode("ascii")))
    if forwarded is not None:
        headers.append((b"x-forwarded-for", forwarded.encode("ascii")))
    return Request({"type": "http", "client": (peer, 12345), "headers": headers})


def test_register_returns_user_and_http_only_cookie(client):
    response = _register(client, "RegisterCookie")
    assert response.status_code == 201
    body = response.json()
    assert set(body) == {"user", "recovery_code"}
    user = body["user"]
    assert user["id"] > 0
    assert user["username"] == "RegisterCookie"
    assert user["created_at"]
    assert set(user) == {"id", "username", "created_at"}

    cookie = response.headers["set-cookie"]
    assert "HttpOnly" in cookie
    assert "Path=/" in cookie
    assert "SameSite=lax" in cookie
    assert f"Max-Age={auth.SESSION_DAYS * 86400}" in cookie
    assert response.headers["cache-control"] == "no-store"
    assert client.cookies.get(auth.COOKIE_NAME)


def test_register_recovery_code_has_expected_shape_and_alphabet(client):
    response = _register(client, "RecoveryShape")
    assert response.status_code == 201
    recovery_code = response.json()["recovery_code"]
    parts = recovery_code.split("-")
    assert [len(part) for part in parts] == [4, 4, 4, 4]
    assert len("".join(parts)) == 16
    assert set("".join(parts)) <= set(auth.RECOVERY_CODE_ALPHABET)


def test_recovery_code_is_stored_only_as_a_normalized_hash(client):
    body = _register(client, "RecoveryHash").json()
    recovery_code = body["recovery_code"]
    with db.connection() as conn:
        stored_hash = conn.execute(
            "SELECT recovery_code_hash FROM users WHERE id = ?",
            (body["user"]["id"],),
        ).fetchone()["recovery_code_hash"]
    normalized = "".join(char for char in recovery_code.upper() if char.isalnum())
    expected_hash = hashlib.sha256(normalized.encode("utf-8")).hexdigest()
    assert stored_hash != recovery_code
    assert stored_hash == expected_hash


def test_duplicate_username_is_case_insensitive(client):
    assert _register(client, "CaseAlice").status_code == 201
    response = _register(client, "casealice")
    assert response.status_code == 409
    assert response.json() == {"detail": "That username is taken."}


def test_registration_rolls_back_user_when_session_insert_fails(client, monkeypatch):
    def fail_session_insert(user_id, conn=None):
        raise RuntimeError("session insert failed")

    monkeypatch.setattr(auth, "create_session", fail_session_insert)
    response = _register(client, "RegisterRollback")
    assert response.status_code == 500
    with db.connection() as conn:
        assert conn.execute(
            "SELECT COUNT(*) FROM users WHERE username_lower = 'registerrollback'"
        ).fetchone()[0] == 0


@pytest.mark.parametrize("username", ["ab", "bad-dash", "AdMiN", "a" * 21])
def test_invalid_usernames_return_400(client, username):
    response = _register(client, username)
    assert response.status_code == 400
    assert response.json()["detail"]


@pytest.mark.parametrize("password", ["short1", "abcdefgh", "a1" * 65])
def test_weak_passwords_return_400(client, password):
    response = _register(client, "PasswordRules", password)
    assert response.status_code == 400
    assert response.json()["detail"]


def test_login_success_returns_user_and_cookie(client):
    _register(client, "LoginSuccess")
    client.cookies.clear()
    response = client.post(
        "/api/auth/login",
        json={"username": "loginsuccess", "password": "Password123"},
    )
    assert response.status_code == 200
    assert response.json()["user"]["username"] == "LoginSuccess"
    assert response.headers["set-cookie"]
    assert client.cookies.get(auth.COOKIE_NAME)


def test_wrong_password_has_generic_login_error(client):
    _register(client, "WrongPassword")
    client.cookies.clear()
    response = client.post(
        "/api/auth/login",
        json={"username": "WrongPassword", "password": "Incorrect123"},
    )
    assert response.status_code == 401
    assert response.json() == {"detail": "Invalid username or password."}


def test_unknown_user_has_identical_login_error(client):
    _register(client, "EnumerationUser")
    client.cookies.clear()
    wrong_password = client.post(
        "/api/auth/login",
        json={"username": "EnumerationUser", "password": "Incorrect123"},
    )
    unknown_user = client.post(
        "/api/auth/login",
        json={"username": "NobodyHere", "password": "Incorrect123"},
    )
    assert wrong_password.status_code == unknown_user.status_code == 401
    assert wrong_password.json() == unknown_user.json()


def test_successful_recovery_resets_password_and_signs_user_in(client):
    registered = _register(client, "RecoverSuccess").json()
    client.cookies.clear()
    response = client.post(
        "/api/auth/recover",
        json={
            "username": "RecoverSuccess",
            "recovery_code": registered["recovery_code"],
            "password": "NewPassword2",
        },
    )
    assert response.status_code == 200
    assert response.json() == {"user": registered["user"]}
    assert response.headers["set-cookie"]
    assert client.cookies.get(auth.COOKIE_NAME)
    assert response.headers["cache-control"] == "no-store"

    client.cookies.clear()
    old_login = client.post(
        "/api/auth/login",
        json={"username": "RecoverSuccess", "password": "Password123"},
    )
    new_login = client.post(
        "/api/auth/login",
        json={"username": "RecoverSuccess", "password": "NewPassword2"},
    )
    assert old_login.status_code == 401
    assert new_login.status_code == 200


def test_recovery_revokes_existing_sessions(client):
    registered = _register(client, "RecoverSessions").json()
    old_token = client.cookies.get(auth.COOKIE_NAME)
    response = client.post(
        "/api/auth/recover",
        json={
            "username": "RecoverSessions",
            "recovery_code": registered["recovery_code"],
            "password": "NewPassword2",
        },
    )
    assert response.status_code == 200
    new_token = client.cookies.get(auth.COOKIE_NAME)
    assert new_token != old_token

    client.cookies.clear()
    client.cookies.set(auth.COOKIE_NAME, old_token, path="/")
    assert client.get("/api/auth/me").status_code == 401
    client.cookies.clear()
    client.cookies.set(auth.COOKIE_NAME, new_token, path="/")
    assert client.get("/api/auth/me").status_code == 200


def test_wrong_recovery_code_has_generic_error(client):
    _register(client, "RecoverWrongCode")
    response = client.post(
        "/api/auth/recover",
        json={
            "username": "RecoverWrongCode",
            "recovery_code": "AAAA-AAAA-AAAA-AAAA",
            "password": "NewPassword2",
        },
    )
    assert response.status_code == 401
    assert response.json() == {"detail": "Invalid username or recovery code."}


def test_unknown_recovery_username_has_identical_error(client):
    registered = _register(client, "RecoverKnown").json()
    wrong_code = client.post(
        "/api/auth/recover",
        json={
            "username": "RecoverKnown",
            "recovery_code": "AAAA-AAAA-AAAA-AAAA",
            "password": "NewPassword2",
        },
    )
    unknown_user = client.post(
        "/api/auth/recover",
        json={
            "username": "RecoverMissing",
            "recovery_code": registered["recovery_code"],
            "password": "NewPassword2",
        },
    )
    assert wrong_code.status_code == unknown_user.status_code == 401
    assert wrong_code.json() == unknown_user.json()


def test_recovery_normalizes_case_and_missing_dashes(client):
    registered = _register(client, "RecoverNormalize").json()
    normalized_code = registered["recovery_code"].replace("-", "").lower()
    response = client.post(
        "/api/auth/recover",
        json={
            "username": "RecoverNormalize",
            "recovery_code": normalized_code,
            "password": "NewPassword2",
        },
    )
    assert response.status_code == 200
    assert response.json() == {"user": registered["user"]}


def test_recovery_rejects_weak_new_password(client):
    registered = _register(client, "RecoverWeakPass").json()
    response = client.post(
        "/api/auth/recover",
        json={
            "username": "RecoverWeakPass",
            "recovery_code": registered["recovery_code"],
            "password": "short1",
        },
    )
    assert response.status_code == 400
    assert response.json()["detail"]


def test_login_does_not_leak_recovery_code(client):
    _register(client, "LoginNoRecovery")
    client.cookies.clear()
    response = client.post(
        "/api/auth/login",
        json={"username": "LoginNoRecovery", "password": "Password123"},
    )
    assert response.status_code == 200
    body = response.json()
    assert set(body) == {"user"}
    assert "recovery_code" not in body
    assert "recovery_code" not in body["user"]


def test_legacy_user_without_recovery_code_gets_same_generic_error(client):
    registered = _register(client, "RecoverLegacy").json()
    with db.connection() as conn:
        conn.execute(
            "UPDATE users SET recovery_code_hash = NULL WHERE id = ?",
            (registered["user"]["id"],),
        )
    response = client.post(
        "/api/auth/recover",
        json={
            "username": "RecoverLegacy",
            "recovery_code": registered["recovery_code"],
            "password": "NewPassword2",
        },
    )
    assert response.status_code == 401
    assert response.json() == {"detail": "Invalid username or recovery code."}


def test_me_with_session_returns_public_user(client):
    registered = _register(client, "MeCookie").json()["user"]
    response = client.get("/api/auth/me")
    assert response.status_code == 200
    assert response.json() == {"user": registered}
    assert response.headers["cache-control"] == "no-store"


def test_me_anonymous_returns_401(client):
    client.cookies.clear()
    response = client.get("/api/auth/me")
    assert response.status_code == 401
    assert response.json() == {"detail": "Not signed in"}
    assert response.headers["cache-control"] == "no-store"


def test_logout_clears_cookie_and_deletes_session_row(client):
    user = _register(client, "LogoutUser").json()["user"]
    token = client.cookies.get(auth.COOKIE_NAME)
    token_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()

    response = client.post("/api/auth/logout")
    assert response.status_code == 200
    assert response.json() == {"ok": True}
    assert "Max-Age=0" in response.headers["set-cookie"]
    with db.connection() as conn:
        assert conn.execute(
            "SELECT COUNT(*) FROM sessions WHERE token_hash = ?", (token_hash,)
        ).fetchone()[0] == 0
        assert conn.execute(
            "SELECT COUNT(*) FROM sessions WHERE user_id = ?", (user["id"],)
        ).fetchone()[0] == 0
    assert client.get("/api/auth/me").status_code == 401

    client.cookies.clear()
    anonymous_logout = client.post("/api/auth/logout")
    assert anonymous_logout.status_code == 200
    assert anonymous_logout.json() == {"ok": True}


def test_expired_session_is_rejected(client):
    user = _register(client, "ExpiredUser").json()["user"]
    with db.connection() as conn:
        conn.execute(
            "UPDATE sessions SET expires_at = datetime('now', '-1 day') WHERE user_id = ?",
            (user["id"],),
        )
    response = client.get("/api/auth/me")
    assert response.status_code == 401
    assert response.json() == {"detail": "Not signed in"}


def test_refreshed_session_extends_expiry_and_reissues_cookie(client):
    user = _register(client, "RefreshCookie").json()["user"]
    token = client.cookies.get(auth.COOKIE_NAME)
    with db.connection() as conn:
        conn.execute(
            """
            UPDATE sessions
            SET last_seen_at = datetime('now', '-25 hours'),
                expires_at = datetime('now', '+2 days')
            WHERE user_id = ?
            """,
            (user["id"],),
        )
        old_expiry = conn.execute(
            "SELECT expires_at FROM sessions WHERE user_id = ?", (user["id"],)
        ).fetchone()["expires_at"]

    refreshed = client.get("/api/auth/me")
    assert refreshed.status_code == 200
    assert f"{auth.COOKIE_NAME}={token}" in refreshed.headers["set-cookie"]
    assert f"Max-Age={auth.SESSION_DAYS * 86400}" in refreshed.headers["set-cookie"]
    with db.connection() as conn:
        new_expiry = conn.execute(
            "SELECT expires_at FROM sessions WHERE user_id = ?", (user["id"],)
        ).fetchone()["expires_at"]
    assert new_expiry > old_expiry

    unrefreshed = client.get("/api/auth/me")
    assert unrefreshed.status_code == 200
    assert "set-cookie" not in unrefreshed.headers


def test_session_token_is_stored_only_as_a_hash(client):
    user = _register(client, "TokenStorage").json()["user"]
    token = client.cookies.get(auth.COOKIE_NAME)
    with db.connection() as conn:
        token_hash = conn.execute(
            "SELECT token_hash FROM sessions WHERE user_id = ?", (user["id"],)
        ).fetchone()["token_hash"]
    assert token_hash != token
    assert token_hash == hashlib.sha256(token.encode("utf-8")).hexdigest()


def test_password_hash_roundtrip_and_malformed_values():
    stored = auth.hash_password("CorrectHorse1")
    assert stored.startswith("scrypt$16384$8$1$")
    assert auth.verify_password("CorrectHorse1", stored)
    assert not auth.verify_password("WrongHorse1", stored)
    for malformed in (
        "",
        "not-a-hash",
        "bcrypt$16384$8$1$AAAA$BBBB",
        "scrypt$16384$8$1$not base64$also-not-base64",
        "scrypt$0$8$1$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
    ):
        assert not auth.verify_password("CorrectHorse1", malformed)


def test_anonymous_submission_still_records_null_user(client, monkeypatch):
    client.cookies.clear()
    _patch_judge(monkeypatch)
    problem_id = "custom-auth-anonymous"
    response = client.post(
        "/api/submissions",
        json=helpers.custom_body(helpers.SUM_TWO, [{"input": "1", "expected": "1\n"}], problem_id),
    )
    assert response.status_code == 200
    assert response.json()["verdict"] == "AC"
    row = _submission(problem_id)
    assert row is not None
    assert row["user_id"] is None


def test_authenticated_submission_records_user_id(client, monkeypatch):
    user = _register(client, "AuthSubmission").json()["user"]
    _patch_judge(monkeypatch)
    problem_id = "custom-auth-user"
    response = client.post(
        "/api/submissions",
        json=helpers.custom_body(helpers.SUM_TWO, [{"input": "1", "expected": "1\n"}], problem_id),
    )
    assert response.status_code == 200
    row = _submission(problem_id)
    assert row is not None
    assert row["user_id"] == user["id"]


def test_login_rate_limit_returns_429_and_retry_after(client, monkeypatch):
    limiter = auth.LoginRateLimiter(username_limit=3, ip_limit=30)
    monkeypatch.setattr(auth_routes, "login_rate_limiter", limiter)
    credentials = {"username": "RateLimited", "password": "Incorrect123"}
    for _ in range(3):
        assert client.post("/api/auth/login", json=credentials).status_code == 401

    response = client.post("/api/auth/login", json=credentials)
    assert response.status_code == 429
    retry_after = int(response.headers["retry-after"])
    assert 1 <= retry_after <= 300
    assert response.json() == {
        "detail": f"Too many attempts. Try again in {retry_after} seconds."
    }


def test_rate_limit_per_ip_spans_different_usernames():
    limiter = auth.LoginRateLimiter(username_limit=10, ip_limit=3)
    for username in ("IpUserOne", "IpUserTwo", "IpUserThree"):
        assert limiter.check("203.0.113.10", username) is None
    retry_after = limiter.check("203.0.113.10", "IpUserFour")
    assert retry_after is not None
    assert 1 <= retry_after <= 300


def test_loopback_peer_honours_forwarded_headers(monkeypatch):
    monkeypatch.setattr(auth, "TRUST_PROXY", False)
    cloudflare = _request_from(
        "127.0.0.1",
        connecting_ip="198.51.100.20",
        forwarded="198.51.100.21, 203.0.113.20",
    )
    assert auth.client_ip(cloudflare) == "198.51.100.20"

    forwarded = _request_from("::1", forwarded="198.51.100.21, 203.0.113.20")
    assert auth.client_ip(forwarded) == "203.0.113.20"


def test_spoofed_first_forwarded_entry_does_not_bypass_ip_limit(monkeypatch):
    monkeypatch.setattr(auth, "TRUST_PROXY", False)
    limiter = auth.LoginRateLimiter(username_limit=10, ip_limit=2)
    for index in (1, 2):
        request = _request_from(
            "127.0.0.1", forwarded=f"198.51.100.{index}, 203.0.113.30"
        )
        assert limiter.check(auth.client_ip(request), f"ForwardedUser{index}") is None

    spoofed = _request_from(
        "127.0.0.1", forwarded="198.51.100.3, 203.0.113.30"
    )
    assert auth.client_ip(spoofed) == "203.0.113.30"
    assert limiter.check(auth.client_ip(spoofed), "ForwardedUser3") is not None


def test_untrusted_non_loopback_peer_ignores_forwarded_headers(monkeypatch):
    monkeypatch.setattr(auth, "TRUST_PROXY", False)
    request = _request_from(
        "203.0.113.40",
        connecting_ip="198.51.100.40",
        forwarded="198.51.100.41, 203.0.113.41",
    )
    assert auth.client_ip(request) == "203.0.113.40"

    monkeypatch.setattr(auth, "TRUST_PROXY", True)
    assert auth.client_ip(request) == "198.51.100.40"


def test_non_admin_cannot_list_users(client, monkeypatch):
    _register(client, "RegularUser")
    monkeypatch.setattr(auth, "ADMINS", set())
    response = client.get("/api/admin/users")
    assert response.status_code == 403
    assert response.json() == {"detail": "Admin access required"}


def test_admin_resets_password_and_revokes_old_password(client, monkeypatch):
    _register(client, "ResetTarget", "OldPassword1")
    client.cookies.clear()
    _register(client, "AuthAdmin", "AdminPassword1")
    monkeypatch.setattr(auth, "ADMINS", {"authadmin"})

    users = client.get("/api/admin/users")
    assert users.status_code == 200
    assert {user["username"] for user in users.json()["users"]} >= {
        "ResetTarget",
        "AuthAdmin",
    }
    response = client.post(
        "/api/admin/users/resettarget/reset-password",
        json={"password": "NewPassword2"},
    )
    assert response.status_code == 200
    assert response.json() == {"ok": True}

    client.cookies.clear()
    old_login = client.post(
        "/api/auth/login",
        json={"username": "ResetTarget", "password": "OldPassword1"},
    )
    new_login = client.post(
        "/api/auth/login",
        json={"username": "ResetTarget", "password": "NewPassword2"},
    )
    assert old_login.status_code == 401
    assert new_login.status_code == 200


def test_admin_deletes_user_and_cascades_sessions(client, monkeypatch):
    target = _register(client, "DeleteTarget").json()["user"]
    client.cookies.clear()
    _register(client, "DeleteAdmin")
    monkeypatch.setattr(auth, "ADMINS", {"deleteadmin"})

    response = client.delete("/api/admin/users/deletetarget")
    assert response.status_code == 200
    assert response.json() == {"ok": True}
    with db.connection() as conn:
        assert conn.execute(
            "SELECT COUNT(*) FROM users WHERE id = ?", (target["id"],)
        ).fetchone()[0] == 0
        assert conn.execute(
            "SELECT COUNT(*) FROM sessions WHERE user_id = ?", (target["id"],)
        ).fetchone()[0] == 0
    assert client.delete("/api/admin/users/deletetarget").status_code == 404


def test_init_db_migrates_old_submissions_without_losing_rows(client, monkeypatch, tmp_path):
    database_path = tmp_path / "old-schema.db"
    with sqlite3.connect(database_path) as conn:
        conn.execute(
            """
            CREATE TABLE submissions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                problem_id TEXT NOT NULL,
                code TEXT NOT NULL,
                verdict TEXT NOT NULL,
                results TEXT NOT NULL,
                created_at TEXT NOT NULL DEFAULT (datetime('now'))
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT NOT NULL,
                username_lower TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                created_at TEXT NOT NULL DEFAULT (datetime('now'))
            )
            """
        )
        conn.execute(
            "INSERT INTO submissions (problem_id,code,verdict,results) VALUES (?,?,?,?)",
            ("legacy-problem", "int main(){}", "AC", "[]"),
        )
        conn.execute(
            "INSERT INTO users (username,username_lower,password_hash) VALUES (?,?,?)",
            ("LegacyUser", "legacyuser", "old-hash"),
        )

    monkeypatch.setattr(db, "DB_PATH", str(database_path))
    store.init_db()
    with db.connection() as conn:
        columns = {
            row["name"] for row in conn.execute("PRAGMA table_info(submissions)").fetchall()
        }
        user_columns = {
            row["name"] for row in conn.execute("PRAGMA table_info(users)").fetchall()
        }
        row = conn.execute(
            "SELECT problem_id,code,verdict,user_id FROM submissions"
        ).fetchone()
        legacy_user = conn.execute(
            "SELECT username,recovery_code_hash FROM users WHERE username_lower = 'legacyuser'"
        ).fetchone()
        assert conn.execute("SELECT COUNT(*) FROM sessions").fetchone()[0] == 0
    assert "user_id" in columns
    assert "recovery_code_hash" in user_columns
    assert dict(legacy_user) == {"username": "LegacyUser", "recovery_code_hash": None}
    assert dict(row) == {
        "problem_id": "legacy-problem",
        "code": "int main(){}",
        "verdict": "AC",
        "user_id": None,
    }


def test_cors_credentials_use_explicit_development_origins_by_default(client, monkeypatch):
    import importlib

    from fastapi.testclient import TestClient

    import app.main as main_mod

    origin = "http://localhost:3000"
    assert main_mod._cors_allowed_origins() == [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ]
    with monkeypatch.context() as patch:
        patch.setenv("CPJUDGE_ALLOW_ORIGINS", "*")
        with pytest.raises(RuntimeError, match="must list explicit origins"):
            main_mod._cors_allowed_origins()

    response = client.get("/api/health", headers={"Origin": origin})
    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == origin
    assert response.headers["access-control-allow-credentials"] == "true"

    with_cookie = client.get(
        "/api/health",
        headers={"Origin": origin, "Cookie": f"{auth.COOKIE_NAME}=placeholder"},
    )
    assert with_cookie.status_code == 200
    assert with_cookie.headers["access-control-allow-origin"] == origin
    assert with_cookie.headers["access-control-allow-credentials"] == "true"

    preflight = client.options(
        "/api/health",
        headers={
            "Origin": origin,
            "Access-Control-Request-Method": "GET",
            "Access-Control-Request-Headers": "content-type",
        },
    )
    assert preflight.status_code == 200
    assert preflight.headers["access-control-allow-origin"] == origin
    assert preflight.headers["access-control-allow-credentials"] == "true"
    assert "content-type" in preflight.headers["access-control-allow-headers"]

    # Build an isolated app to exercise the direct-backend configuration that
    # browsers need for credentialed requests without an existing cookie.
    with monkeypatch.context() as patch:
        patch.setenv("CPJUDGE_ALLOW_ORIGINS", origin)
        isolated_main = importlib.reload(main_mod)
        with TestClient(isolated_main.app, raise_server_exceptions=False) as isolated_client:
            registration = isolated_client.post(
                "/api/auth/register",
                headers={"Origin": origin},
                json={"username": "CorsExplicitUser", "password": "Password123"},
            )
            assert registration.status_code == 201
            assert registration.headers["access-control-allow-origin"] == origin
            assert registration.headers["access-control-allow-credentials"] == "true"
            assert registration.headers["set-cookie"]

            me = isolated_client.get("/api/auth/me", headers={"Origin": origin})
            assert me.status_code == 200
            assert me.headers["access-control-allow-origin"] == origin
            assert me.headers["access-control-allow-credentials"] == "true"

    # Leave the imported module configured from the original environment for
    # tests that monkeypatch its judging functions later in the session.
    importlib.reload(main_mod)
