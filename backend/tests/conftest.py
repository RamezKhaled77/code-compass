"""Shared fixtures for the CP Judge backend test suite.

The app is exercised in-process through FastAPI's TestClient. Application
modules read configuration from the environment at import time, so this
conftest prepares an isolated environment BEFORE anything is imported:

- CPJUDGE_DB points at a throwaway SQLite file, so tests never touch the
  developer's real backend/cpjudge.db.
- Tests marked `docker` drive the real Docker sandbox; they are skipped
  automatically (with a clear reason) when the Docker daemon or the
  cpjudge-runner image is unavailable, so the rest of the suite still runs
  on machines without Docker.
"""
import os
import shutil
import subprocess
import sys
import tempfile

import pytest

BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TESTS_DIR = os.path.dirname(os.path.abspath(__file__))
for _p in (BACKEND_DIR, TESTS_DIR):
    if _p not in sys.path:
        sys.path.insert(0, _p)

_TMP_DIR = tempfile.mkdtemp(prefix="cpjudge-tests-")
os.environ.setdefault("CPJUDGE_DB", os.path.join(_TMP_DIR, "test-cpjudge.db"))

SANDBOX_IMAGE = os.environ.get("CPJUDGE_IMAGE", "cpjudge-runner")


def _docker_ready() -> bool:
    if shutil.which("docker") is None:
        return False
    try:
        subprocess.run(["docker", "info"], capture_output=True, timeout=20, check=True)
        subprocess.run(
            ["docker", "image", "inspect", SANDBOX_IMAGE],
            capture_output=True, timeout=20, check=True,
        )
    except (OSError, subprocess.SubprocessError):
        return False
    return True


DOCKER_READY = _docker_ready()


def pytest_collection_modifyitems(config, items):
    for item in items:
        if "docker" in item.keywords and not DOCKER_READY:
            item.add_marker(pytest.mark.skip(
                reason="Docker daemon or sandbox image unavailable "
                       f"(build it with: docker build -t {SANDBOX_IMAGE} ./runner)"
            ))


@pytest.fixture(scope="session")
def client():
    """In-process TestClient; startup events seed the throwaway database."""
    from fastapi.testclient import TestClient

    from app.main import app

    with TestClient(app, raise_server_exceptions=False) as c:
        yield c
