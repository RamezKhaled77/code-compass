"""Deterministic tracer tests; no Docker or host pygdbmi required."""
import importlib.util
from pathlib import Path
import sys
import types
from unittest.mock import patch


# trace_runner runs inside the sandbox image, so pygdbmi is intentionally not a
# host test dependency. Import it with a stub and replace the controller per test.
_pygdbmi = types.ModuleType("pygdbmi")
_gdbcontroller = types.ModuleType("pygdbmi.gdbcontroller")
_gdbcontroller.GdbController = object
with patch.dict(sys.modules, {
    "pygdbmi": _pygdbmi,
    "pygdbmi.gdbcontroller": _gdbcontroller,
}):
    _spec = importlib.util.spec_from_file_location(
        "trace_runner_under_test",
        Path(__file__).parents[1] / "runner" / "trace_runner.py",
    )
    trace_runner = importlib.util.module_from_spec(_spec)
    _spec.loader.exec_module(trace_runner)


class FakeGdb:
    def __init__(self, writes, reads=()):
        self.writes = list(writes)
        self.reads = list(reads)
        self.commands = []
        self.read_timeouts = []

    def write(self, command, timeout_sec):
        self.commands.append(command)
        return self.writes.pop(0) if self.writes else []

    def get_gdb_response(self, timeout_sec):
        self.read_timeouts.append(timeout_sec)
        if not self.reads:
            raise RuntimeError("no fake GDB response queued")
        return self.reads.pop(0)


def result(token, **payload):
    return {"type": "result", "message": "done", "payload": payload, "token": token}


def console(text):
    return {"type": "console", "payload": text, "token": None}


def notify(message):
    return {"type": "notify", "message": message, "payload": {}, "token": None}


def output(text):
    return {"type": "output", "payload": text, "token": None}


def stack_result(token, functions):
    return result(token, stack=[
        {"func": function, "line": "2", "file": "main.cpp"}
        for function in functions
    ])


def make_tracer(monkeypatch, gdb):
    monkeypatch.setattr(trace_runner, "GdbController", lambda *args, **kwargs: gdb)
    tracer = trace_runner.Tracer("/work/prog", "/work/input.txt", 100)
    tracer._command_token = 40  # token 40 is the delayed previous command
    return tracer


def test_frames_ignore_delayed_old_stack(monkeypatch):
    gdb = FakeGdb(
        writes=[[stack_result(40, ["old"])]],
        reads=[[stack_result(41, ["fib", "main"])]],
    )
    tracer = make_tracer(monkeypatch, gdb)

    frames = tracer.frames()

    assert [frame["function"] for frame in frames] == ["fib", "main"]
    assert gdb.commands == ["41-stack-list-frames"]
    assert len(gdb.read_timeouts) == 1


def test_frames_accept_current_empty_stack_without_retry(monkeypatch):
    gdb = FakeGdb(writes=[[
        stack_result(40, ["main"]),
        stack_result(41, []),
    ]])
    tracer = make_tracer(monkeypatch, gdb)

    assert tracer.frames() == []
    assert gdb.commands == ["41-stack-list-frames"]
    assert gdb.read_timeouts == []


def test_locals_use_only_current_variables_result(monkeypatch):
    old = {"name": "old", "value": "1"}
    current = {"name": "x", "value": "2"}
    gdb = FakeGdb(
        writes=[[result(40, variables=[old])]],
        reads=[[result(41, variables=[current])]],
    )
    tracer = make_tracer(monkeypatch, gdb)
    tracer.current_function = "main"
    tracer._type_cache = {("main", "old"): "int", ("main", "x"): "int"}

    locals_, arrays = tracer.locals_and_arrays(4)

    assert locals_ == [{"name": "x", "type": "int", "value": "2"}]
    assert arrays == []


def test_whatis_ignores_delayed_previous_console_output(monkeypatch):
    gdb = FakeGdb(
        writes=[[console("type = long long\n"), result(40)]],
        reads=[[console("type = int\n"), result(41)]],
    )
    tracer = make_tracer(monkeypatch, gdb)
    tracer.current_function = "main"

    assert tracer.type_of("value") == "int"


def test_eval_int_ignores_delayed_previous_print_output(monkeypatch):
    gdb = FakeGdb(
        writes=[[console("$1 = 99\n"), result(40)]],
        reads=[[console("$2 = 7\n"), result(41)]],
    )
    tracer = make_tracer(monkeypatch, gdb)

    assert tracer.eval_int("i") == 7


def test_cmd_preserves_async_records_and_tokens(monkeypatch):
    stale_console = console("stale text\n")
    stale_result = result(40)
    stopped = notify("stopped")
    current_console = console("current text\n")
    current_result = result(41)
    program_output = output("5\n")
    second_result = result(42)
    gdb = FakeGdb(writes=[
        [stale_console, stale_result, stopped, current_console,
         current_result, program_output],
        [second_result],
    ])
    tracer = make_tracer(monkeypatch, gdb)

    assert tracer.cmd("-first") == [stopped, current_console, current_result]
    assert tracer.cmd("-second") == [program_output, second_result]
    assert gdb.commands == ["41-first", "42-second"]
    assert gdb.read_timeouts == []  # own-token fast path needs no extra reads


def test_load_source_replaces_invalid_utf8(monkeypatch, tmp_path):
    source_path = tmp_path / "main.cpp"
    source_path.write_bytes(
        b"int main() {\n    // legacy \x97 dash\n    int value = 1;\n}\n"
    )
    monkeypatch.setattr(trace_runner, "USER_SOURCE", str(source_path))
    tracer = make_tracer(monkeypatch, FakeGdb(writes=[]))

    tracer._load_source()

    assert tracer.source_lines[1] == "    // legacy \ufffd dash"
    assert tracer.decl_lines["value"] == [3]


def test_run_replaces_invalid_utf8_program_stdout(monkeypatch, tmp_path):
    stdout_path = tmp_path / "trace_stdout.txt"
    stdout_path.write_bytes("em dash —; legacy ".encode("utf-8") + b"\x97\n")
    tracer = make_tracer(monkeypatch, FakeGdb(writes=[]))
    tracer.stdout_path = str(stdout_path)
    monkeypatch.setattr(tracer, "setup", lambda: None)
    monkeypatch.setattr(tracer, "frames", lambda: [])
    monkeypatch.setattr(tracer, "cmd", lambda *args, **kwargs: [])

    result = tracer.run()

    assert result == {
        "steps": [],
        "truncated": False,
        "stdout": "em dash —; legacy \ufffd\n",
    }
