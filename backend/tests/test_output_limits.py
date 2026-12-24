import subprocess
import sys

import pytest

from app import sandbox


def test_capture_is_bounded_on_both_pipes():
    code = 'import sys; sys.stdout.buffer.write(b"x"*1000000); sys.stderr.buffer.write(b"y"*1000000)'
    result = sandbox._bounded_run([sys.executable, "-c", code], timeout=10, stdout_limit=1024)
    assert result.returncode == 0
    assert result.stdout == b"x" * 1025
    assert result.stderr == b"y" * (sandbox.MAX_OUTPUT_BYTES + 1)


def test_capture_keeps_input_and_normal_output():
    result = sandbox._bounded_run(
        [sys.executable, "-c", "import sys; print(sys.stdin.read())"],
        timeout=5, stdin_data="abc"
    )
    assert result.returncode == 0
    assert result.stdout.strip() == b"abc"


def test_capture_timeout_kills_client():
    with pytest.raises(subprocess.TimeoutExpired):
        sandbox._bounded_run([sys.executable, "-c", "import time; time.sleep(10)"], timeout=0.2)
