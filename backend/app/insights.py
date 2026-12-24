"""Small pure detectors over trace payloads and sanitizer stderr."""
from __future__ import annotations

import re

MAX_INSIGHTS = 8
RECURSION_DEPTH = 200  # Above ordinary recursion examples; marks only clear runaway growth.

# Keep user-facing diagnostic copy centralized for later reuse/translation.
FINDING_COPY = {
    "vector-out-of-range": ("Vector index out of range", "Check that the index is between 0 and size - 1 before accessing the vector."),
    "heap-buffer-overflow": ("Heap buffer overflow", "An access went past a dynamically allocated buffer. Check the allocation size and index."),
    "stack-buffer-overflow": ("Stack buffer overflow", "An access went past a local array. Check the array bounds and loop limits."),
    "global-buffer-overflow": ("Global buffer overflow", "An access went past a global array. Check the array bounds and index."),
    "heap-use-after-free": ("Use after free", "This memory was accessed after it had been released. Keep the object alive until its last use."),
    "stack-overflow": ("Stack overflow", "The call stack grew until it ran out of space. Check that recursive calls have a reachable stopping condition."),
    "signed-integer-overflow": ("Signed integer overflow", "The result is outside this integer type's range. Use a wider type or check the values before the operation."),
    "division-by-zero": ("Division by zero", "Check that the divisor is not zero before dividing."),
    "index-out-of-bounds": ("Array index out of bounds", "Check that the index stays within the array's valid range."),
    "shift-exponent": ("Invalid shift amount", "The shift amount must be non-negative and smaller than the number of bits in the value's type."),
    "null-pointer": ("Null pointer dereference", "Check that the pointer refers to an object before dereferencing it."),
    "segmentation-fault": ("Segmentation fault", "The program accessed memory it could not use. Inspect the reported line and nearby pointer or index operations."),
}


def _state(step):
    return (step.get("line"), step.get("function"),
            repr(sorted(step.get("locals", []), key=lambda x: x.get("name", ""))),
            repr(sorted(step.get("arrays", []), key=lambda x: x.get("name", ""))),
            repr(step.get("stack", [])))


def analyze_trace(steps: list[dict], source: str = "") -> list[dict]:
    """Return bounded deterministic/possible insights from existing trace data."""
    found = []
    seen: dict[tuple, list[int]] = {}
    source_lines = source.splitlines()
    stdin_read = re.compile(r"\bcin\s*(?:>>|\.get\s*\(|\.read\s*\(|\.ignore\s*\()|\bgetline\s*\(\s*cin|\bscanf\s*\(|\bgetchar\s*\(")
    for pos, step in enumerate(steps):
        key = _state(step)
        positions = seen.setdefault(key, [])
        positions.append(pos)
        if len(positions) >= 3:
            cycle_steps = steps[positions[-2]:pos + 1]
            cycle_reads_stdin = any(
                isinstance(row.get("line"), int)
                and 1 <= row["line"] <= len(source_lines)
                and stdin_read.search(source_lines[row["line"] - 1])
                for row in cycle_steps
            )
            if not cycle_reads_stdin:
                found.append({"kind": "infinite-loop", "confidence": "confirmed",
                              "step": step.get("step", pos), "line": step.get("line"),
                              "message": "Program state repeated without changing",
                              "evidence": "The same line, function, locals, and array contents appeared three times without an input read in the repeated cycle."})
                break

    for pos, step in enumerate(steps):
        depth = len(step.get("stack", []))
        if depth > RECURSION_DEPTH:
            found.append({"kind": "runaway-recursion", "confidence": "possible",
                          "step": step.get("step", pos), "line": step.get("line"),
                          "message": "Call stack is growing rapidly",
                          "evidence": f"The trace reached {depth} stack frames (threshold: {RECURSION_DEPTH})."})
            break

    for pos, step in enumerate(steps):
        accesses = step.get("array_accesses", [])
        for access in accesses:
            arr = next((a for a in step.get("arrays", []) if a.get("name") == access.get("array")), None)
            if not arr or not arr.get("indexable"):
                continue
            idx, size = access.get("index"), len(arr.get("values", []))
            if isinstance(idx, int) and (idx < 0 or idx >= size):
                # GDB can expose an uninitialized loop variable on its declaration step.
                following = steps[pos + 1] if pos + 1 < len(steps) else {}
                persists = any(a.get("array") == access.get("array") and a.get("expr") == access.get("expr") and a.get("index") == idx
                               for a in following.get("array_accesses", []))
                if not persists:
                    continue
                found.append({"kind": "out-of-bounds-access", "confidence": "possible",
                              "step": step.get("step", pos), "line": step.get("line"),
                              "message": "Array index may be out of range",
                              "evidence": f"{access.get('array')}[{idx}] is outside the {size} available values, and the same access persists in the next step."})
                break
        if len(found) >= MAX_INSIGHTS:
            break
    return found[:MAX_INSIGHTS]


def _user_line(stderr: str) -> int | None:
    for pat in (r"main\.cpp:(\d+)(?::\d+)?", r"/work/[^:\n]+:(\d+)(?::\d+)?"):
        m = re.search(pat, stderr)
        if m:
            return int(m.group(1))
    return None


def parse_sanitizer(stderr: str) -> dict | None:
    """Parse only the first recognized sanitizer finding from stderr."""
    raw = stderr[:20000]
    if not re.search(r"AddressSanitizer|UndefinedBehaviorSanitizer|runtime error:|__glibcxx_assert|Assertion '__n", raw, re.I):
        return None
    line = _user_line(raw)
    patterns = [
        ("vector-out-of-range", r"(?:vector.*(?:subscript|index|out of range)|__glibcxx_assert\(.*(?:size|__n)|Assertion '__n\s*<\s*this->size\(\)'|__n\s*\(which is\s*-?\d+\)).*", True),
        ("heap-buffer-overflow", r"ERROR: AddressSanitizer: heap-buffer-overflow", False),
        ("heap-buffer-overflow", r"runtime error: (?:load|store) to address 0x6[0-9a-f]+.*?with insufficient space for an object of type", False),
        ("stack-buffer-overflow", r"ERROR: AddressSanitizer: stack-buffer-overflow", False),
        ("global-buffer-overflow", r"ERROR: AddressSanitizer: global-buffer-overflow", False),
        ("heap-use-after-free", r"ERROR: AddressSanitizer: heap-use-after-free", False),
        ("stack-overflow", r"ERROR: AddressSanitizer: stack-overflow", False),
        ("signed-integer-overflow", r"runtime error: signed integer overflow", False),
        ("division-by-zero", r"runtime error: division by zero", False),
        ("index-out-of-bounds", r"runtime error: index .* out of bounds", False),
        ("shift-exponent", r"runtime error: shift exponent", False),
        ("null-pointer", r"runtime error: (?:load|store) of null pointer|AddressSanitizer: SEGV on unknown address 0x0", False),
        ("segmentation-fault", r"AddressSanitizer: SEGV|runtime error:.*null pointer", False),
    ]
    kind, match = "unknown", None
    detail = None
    candidates = []
    for candidate, pattern, has_detail in patterns:
        m = re.search(pattern, raw, re.I | re.S)
        if m:
            candidates.append((m.start(), candidate, m))
    if candidates:
        _, kind, match = min(candidates, key=lambda item: item[0])
        if kind == "vector-out-of-range":
            values = re.search(r"__n\s*\(which is\s*(-?\d+)\).*?size\s*\(which is\s*(\d+)\)", raw, re.S)
            if values:
                detail = {"index": int(values.group(1)), "size": int(values.group(2))}
    # Keep just diagnostic text, dropping absolute paths and include stacks.
    lines = []
    for text in raw.splitlines():
        if "/usr/" in text:
            continue
        if "/work/" in text:
            text = re.sub(r"/work/main\.cpp", "main.cpp", text)
            text = re.sub(r"/work/[^\s:()]+", "", text)
        if "main.cpp:" not in text and not re.search(
                r"AddressSanitizer|UndefinedBehaviorSanitizer|runtime error:|Assertion '__n", text, re.I):
            continue
        text = re.sub(r"\s+", " ", text).strip()
        if text:
            lines.append(text)
    excerpt = "\n".join(lines)[:2000]
    title, explanation = FINDING_COPY.get(kind, ("Unknown sanitizer finding", ""))
    out = {"kind": kind, "line": line, "message": title,
           "explanation": explanation, "excerpt": excerpt}
    if detail:
        out["detail"] = detail
    if kind == "unknown":
        out = {"kind": kind, "line": line, "message": title, "explanation": "", "excerpt": excerpt}
    return out if match or raw.strip() else None


def diagnostic_finding(stderr: str, exit_code: int | None, timed_out: bool) -> dict | None:
    """Choose a finding only from sanitizer evidence or a proven SIGSEGV."""
    if timed_out:
        return None
    finding = parse_sanitizer(stderr)
    if finding is not None:
        return finding
    # subprocess uses a negative return code only when the child was terminated
    # by a signal. A positive status such as 139 could also be an explicit exit.
    if exit_code == -11:  # SIGSEGV
        title, explanation = FINDING_COPY["segmentation-fault"]
        return {"kind": "segmentation-fault", "line": None, "message": title,
                "explanation": explanation, "excerpt": ""}
    return None
