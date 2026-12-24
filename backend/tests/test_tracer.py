"""Tracer semantics tests, driven through the real gdb-in-Docker path.

Each test guards one of the trace-correctness bugs found and fixed in
earlier stages (declaration-order visibility, cross-block shadowing, map
rendering, array-index highlighting) plus the basic fib smoke property.
"""
import pytest

from helpers import trace

pytestmark = pytest.mark.docker

FIB = """#include <iostream>
int fib(int n) { return n < 2 ? n : fib(n - 1) + fib(n - 2); }
int main() { std::cout << fib(5); }
"""

UNICODE_PROGRAM = """#include <iostream>
int main() {
    // em dash — and Arabic ش
    std::cout << "unicode — ش";
    return 0;
}
"""


def test_fib_trace_stack_grows_and_shrinks(client):
    r = trace(client, FIB)
    assert r.status_code == 200
    body = r.json()
    assert "error" not in body, body
    steps = body["steps"]
    assert len(steps) >= 5
    assert body["stdout"].strip() == "5"
    for s in steps:  # response schema guard
        assert {"step", "line", "function", "locals", "stack",
                "arrays", "array_accesses"} <= set(s)
    depths = [len(s["stack"]) for s in steps]
    assert max(depths) >= 3   # main -> fib -> fib -> ...
    assert min(depths) == 1   # ... and it unwinds completely


DECL_ORDER = """#include <iostream>
int main() {
    int a = 1;
    std::cout << a;
    int later = a + 1;
    std::cout << later;
    return 0;
}
"""


def test_variable_hidden_before_its_declaration_line(client):
    """A variable declared partway through main must not appear in any step
    sampled before its declaration line, and must appear afterwards."""
    r = trace(client, DECL_ORDER)
    body = r.json()
    assert "error" not in body, body
    decl_line = next(
        i + 1 for i, line in enumerate(DECL_ORDER.splitlines()) if "int later" in line
    )
    early_steps = [s for s in body["steps"] if s["line"] < decl_line]
    assert early_steps, "trace produced no steps before the declaration line"
    for s in early_steps:
        names = [loc["name"] for loc in s["locals"]]
        assert "later" not in names, (s["step"], s["line"], names)
    late_steps = [s for s in body["steps"] if decl_line <= s["line"] <= decl_line + 1]
    assert any("later" in [loc["name"] for loc in s["locals"]] for s in late_steps)


SHADOW = """#include <iostream>
int main() {
    for (int i = 0; i < 3; i++) {
        std::cout << i;
    }
    for (int i = 10; i < 13; i++) {
        std::cout << i;
    }
    return 0;
}
"""


def test_shadowed_loop_variable_does_not_inherit_state(client):
    """Two loops reusing the name `i`: the second loop's samples must show
    only the second loop's values (10..12), never leftovers from the first."""
    r = trace(client, SHADOW)
    body = r.json()
    assert "error" not in body, body
    lines = SHADOW.splitlines()
    first_body = next(i + 1 for i, l in enumerate(lines) if "cout << i" in l and i < 4)
    second_body = next(i + 1 for i, l in enumerate(lines) if "cout << i" in l and i >= 4)

    def i_values(lo, hi):
        return [
            loc["value"]
            for s in body["steps"] if lo <= s["line"] <= hi
            for loc in s["locals"] if loc["name"] == "i"
        ]

    first_vals = i_values(first_body, first_body)
    second_vals = i_values(second_body, second_body)
    # Only body-line samples are asserted: at a loop's header line the fresh
    # `i` is already in scope but not yet initialized, and gdb honestly
    # reports whatever memory it happens to hold there.
    assert first_vals, "first loop body never observed"
    assert second_vals, "second loop body never observed"
    assert set(first_vals) <= {"0", "1", "2"}, first_vals
    assert set(second_vals) <= {"10", "11", "12"}, second_vals


MAP_PROGRAM = """#include <iostream>
#include <map>
#include <string>
int main() {
    std::map<std::string, int> ages;
    ages["ana"] = 30;
    ages["ben"] = 25;
    std::cout << ages["ana"];
    return 0;
}
"""


def test_map_rendered_as_key_value_pairs_not_raw_dump(client):
    r = trace(client, MAP_PROGRAM)
    body = r.json()
    assert "error" not in body, body
    map_entries = [a for s in body["steps"] for a in s["arrays"] if a["name"] == "ages"]
    assert map_entries, "map never rendered"
    entry = map_entries[-1]  # the fully populated sample
    assert entry["indexable"] is False
    assert isinstance(entry["values"], list)
    # gdb pretty-prints string keys with their quotes; strip for comparison.
    assert [k.strip('"') for k in entry.get("keys", [])] == ["ana", "ben"]
    assert entry["values"] == ["30", "25"]
    assert not any("std::map with" in str(v) for s in body["steps"]
                   for a in s["arrays"] if a["name"] == "ages" for v in a["values"])


VECTOR_PROGRAM = """#include <iostream>
#include <vector>
int main() {
    std::vector<int> v = {1, 2, 3, 4, 5};
    int s = 0;
    for (int i = 0; i < 5; i++) {
        s += v[i];
    }
    std::cout << s;
    return 0;
}
"""


def test_array_index_access_is_highlighted(client):
    r = trace(client, VECTOR_PROGRAM)
    body = r.json()
    assert "error" not in body, body
    accesses = [a for s in body["steps"] for a in s["array_accesses"]]
    v_accesses = [a for a in accesses if a["array"] == "v"]
    assert v_accesses, "no array_accesses recorded for v[i]"
    for a in v_accesses:
        assert {"array", "index", "expr"} <= set(a)
        assert a["expr"] == "i"
        assert a["index"] in (0, 1, 2, 3, 4)
    indexed = {a["index"] for a in v_accesses}
    assert len(indexed) >= 3
    vector_entries = [a for s in body["steps"] for a in s["arrays"] if a["name"] == "v"]
    assert vector_entries
    # The very first sample can catch v before its initializer ran (gdb then
    # honestly shows the raw heap), so assert on the initialized state.
    assert any(e["indexable"] is True for e in vector_entries)
    assert any(e["values"] == ["1", "2", "3", "4", "5"] for e in vector_entries)


def test_compile_and_tracer_share_one_container(client, monkeypatch, tmp_path):
    """Visualize pays for one container launch and reliably cleans it up."""
    import app.sandbox as sandbox

    monkeypatch.setattr(sandbox, "COMPILE_CACHE_DIR", str(tmp_path))
    calls = []
    real = sandbox._docker

    def spy(args, timeout, stdin_data=None):
        calls.append(list(args))
        return real(args, timeout, stdin_data=stdin_data)

    monkeypatch.setattr(sandbox, "_docker", spy)
    r = trace(client, FIB + "// one-container-cache-key\n", max_steps=50)
    assert r.status_code == 200
    assert "error" not in r.json(), r.json()

    exec_calls = [c for c in calls if c[0] == "exec"]
    assert len([c for c in calls if c[0] == "run"]) == 1
    assert len([c for c in exec_calls if "g++" in c]) == 1
    assert len([c for c in exec_calls if "/opt/trace_runner.py" in c]) == 1
    assert len({c[2] for c in exec_calls}) == 1
    assert calls[-1][:2] == ["rm", "-f"]


def test_unicode_source_and_program_output(client):
    r = trace(client, UNICODE_PROGRAM)
    assert r.status_code == 200
    body = r.json()
    assert "error" not in body, body
    assert body["steps"]
    assert body["stdout"] == "unicode — ش"
