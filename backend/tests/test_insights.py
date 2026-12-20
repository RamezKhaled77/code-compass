from app.insights import analyze_trace, parse_sanitizer


def step(n=0, line=3, function="main", locals=None, arrays=None, stack=None, accesses=None):
    return {"step": n, "line": line, "function": function,
            "locals": locals or [], "arrays": arrays or [],
            "stack": stack or [{"function": function, "line": line}],
            "array_accesses": accesses or []}


def test_infinite_loop_requires_three_identical_states():
    rows = [step(i) for i in range(4)]
    assert analyze_trace(rows)[0]["kind"] == "infinite-loop"


def test_stdin_loop_not_misreported_as_infinite():
    assert analyze_trace([step(i) for i in range(4)], "cin >> x;") == []


def test_runaway_recursion():
    row = step(stack=[{"function": "fib", "line": 4}] * 201)
    assert analyze_trace([row])[0]["kind"] == "runaway-recursion"


def test_out_of_bounds_access_persists():
    arr = [{"name": "a", "indexable": True, "values": [1, 2]}]
    access = [{"array": "a", "index": 2, "expr": "i"}]
    rows = [step(i, arrays=arr, accesses=access) for i in range(2)]
    assert analyze_trace(rows)[0]["kind"] == "out-of-bounds-access"


def test_loop_initializer_garbage_index_is_ignored():
    arr = [{"name": "a", "indexable": True, "values": [1, 2]}]
    garbage = [{"array": "a", "index": 100, "expr": "i"}]
    assigned = [{"array": "a", "index": 0, "expr": "i"}]
    assert analyze_trace([step(0, arrays=arr, accesses=garbage),
                          step(1, arrays=arr, accesses=assigned)]) == []


def test_sum_two_trace_has_no_insights():
    assert analyze_trace([step(i, line=i + 1) for i in range(4)]) == []


def test_sanitizer_parser_uses_stderr_location_and_hides_environment_paths():
    finding = parse_sanitizer("main.cpp:9:4: runtime error: signed integer overflow: 2147483647 + 1\n/usr/include/thing")
    assert finding["kind"] == "signed-integer-overflow"
    assert finding["line"] == 9
    assert "/usr/" not in finding["excerpt"]


def test_unknown_sanitizer_text_does_not_get_invented_explanation():
    finding = parse_sanitizer("AddressSanitizer: unusual diagnostic category")
    assert finding["kind"] == "unknown"
    assert finding["explanation"] == ""
