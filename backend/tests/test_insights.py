from app.insights import analyze_trace, diagnostic_finding, parse_sanitizer


def step(n=0, line=3, function="main", locals=None, arrays=None, stack=None, accesses=None):
    return {"step": n, "line": line, "function": function,
            "locals": locals or [], "arrays": arrays or [],
            "stack": stack or [{"function": function, "line": line}],
            "array_accesses": accesses or []}


def test_infinite_loop_requires_three_identical_states():
    rows = [step(i) for i in range(4)]
    assert analyze_trace(rows)[0]["kind"] == "infinite-loop"


def test_recursive_stack_growth_is_not_misreported_as_infinite_loop():
    rows = [
        step(i, line=1, function="descend",
             stack=[{"function": "descend", "line": 1}] * (i + 1))
        for i in range(202)
    ]
    insights = analyze_trace(rows)
    assert [item["kind"] for item in insights] == ["runaway-recursion"]


def test_stdin_loop_not_misreported_as_infinite():
    # The read happens inside the repeated cycle, so repeated debugger state
    # alone cannot prove that input consumption did not change program state.
    rows = [step(0, line=2), step(1, line=3), step(2, line=2),
            step(3, line=3), step(4, line=2)]
    source = "int x;\nwhile (true) {\n  cin >> x;\n}"
    assert analyze_trace(rows, source) == []


def test_read_then_infinite_loop_is_still_flagged():
    rows = [step(i, line=3) for i in range(4)]
    source = "int x;\ncin >> x;\nwhile (true) {}"
    assert analyze_trace(rows, source)[0]["kind"] == "infinite-loop"


def test_input_loop_with_changing_state_is_not_flagged():
    rows = [step(i, line=2, locals=[{"name": "x", "value": str(i)}])
            for i in range(4)]
    source = "int x;\nwhile (cin >> x) {}"
    assert analyze_trace(rows, source) == []


def test_top_level_input_and_terminating_loop_is_not_flagged():
    rows = [step(i, line=i + 3, locals=[{"name": "i", "value": str(i)}])
            for i in range(4)]
    source = "int n;\ncin >> n;\nfor (int i = 0; i < n; ++i) {}\nreturn 0;"
    assert analyze_trace(rows, source) == []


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


def test_heap_ubsan_insufficient_space_report_is_recognized():
    raw = ("main.cpp:1:35: runtime error: store to address 0x602000000018 with "
           "insufficient space for an object of type 'int'")
    finding = parse_sanitizer(raw)
    assert finding["kind"] == "heap-buffer-overflow"
    assert finding["line"] == 1


def test_unknown_sanitizer_text_does_not_get_invented_explanation():
    finding = parse_sanitizer("AddressSanitizer: unusual diagnostic category")
    assert finding["kind"] == "unknown"
    assert finding["explanation"] == ""


def test_timed_out_run_never_has_finding():
    assert diagnostic_finding("", 124, True) is None


def test_clean_exit_has_no_finding():
    assert diagnostic_finding("", 0, False) is None


def test_nonzero_exit_without_stderr_has_no_finding():
    assert diagnostic_finding("", 1, False) is None


def test_unclassified_sanitizer_stderr_returns_unknown():
    finding = diagnostic_finding("AddressSanitizer: unusual diagnostic category", 1, False)
    assert finding["kind"] == "unknown"
    assert finding["excerpt"] == "AddressSanitizer: unusual diagnostic category"


def test_only_a_proven_sigsegv_signal_gets_fallback_finding():
    assert diagnostic_finding("", -11, False)["kind"] == "segmentation-fault"
    assert diagnostic_finding("", 139, False) is None
