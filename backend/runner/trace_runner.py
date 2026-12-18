#!/usr/bin/env python3
"""Runs INSIDE the sandbox container.

Drives gdb in Machine Interface mode (mi2) through pygdbmi, stepping the
compiled binary line by line and dumping a JSON trace to stdout.

Usage: python3 trace_runner.py /work/prog /work/input.txt <max_steps>
"""
import json
import os
import re
import sys
import time

from pygdbmi.gdbcontroller import GdbController

MAX_VALUE_LEN = 400
USER_SOURCE = os.environ.get("CPJUDGE_USER_SOURCE", "main.cpp")

# ---- container classification (Bug class 3) -------------------------------
# Whether an STL container is index-addressable (frontend can highlight a[ i ])
# or key-addressed (map) — used to render them appropriately.
INDEXABLE_TYPE_RE = re.compile(r"\b(?:std::)?(?:vector|array)\b")

# ---- source-side declaration detection (Bug classes 1 & 2) ----------------
# Finds "TYPE NAME" (and comma lists of names) so we can tell whether a
# variable is in scope yet at the current source line. It is intentionally a
# heuristic tuned for the built-in problem set — not a full C++ parser.
DECL_FIRST_RE = re.compile(
    r"""(?ix)(?<![\w./>])
        (?P<type>
            long\s+long|unsigned\s+long|unsigned\s+int|unsigned|signed
            |short|int|char|bool|float|double|void|auto|size_t|string|std::string
            |(?:std::)?(?:vector|array|map|unordered_map|unordered_multimap|unordered_set
                         |unordered_multiset|multimap|multiset|set|stack|queue|deque|list)
             \s*<[^>{};]*>
            |[A-Za-z_]\w*
        )
        \s*[&*]*\s+(?P<name>[A-Za-z_]\w*)\b
    """
)
# Compiler-internal names (GCC's range-for temporaries) have a reserved "__" prefix.
MAGIC_RE = re.compile(r"^__")


def _strip_source_junk(line):
    """Remove comments and string/char literals before declaration scanning."""
    line = re.sub(r"/\*.*?\*/", "", line, flags=re.S)
    line = re.sub(r"//.*$", "", line)
    line = re.sub(r"\"(?:[^\"\\\\]|\\\\.)*\"", " ", line)
    line = re.sub(r"'(?:[^'\\\\]|\\\\.)*'", " ", line)
    return line


def _continuation_names(rest):
    """Names that follow the first declarator in a comma-separated declaration
    list, e.g. `int n, target;` -> {target} and `int lo=0, hi=n-1, ans=-1;`
    -> {hi, ans}. Only top-level commas (outside (), [], {}) before the
    statement's ending ';' are considered declarator separators."""
    names = set()
    depth, seg = 0, ""
    segments = []
    for ch in rest:
        if ch in "([{":
            depth += 1
        elif ch in ")]}" and depth > 0:
            depth -= 1
        if ch == "," and depth == 0:
            segments.append(seg)
            seg = ""
        else:
            seg += ch
            if ch == ";" and depth == 0:
                segments.append(seg)
                seg = ""
                break
    if seg.strip():
        segments.append(seg)
    for part in segments:
        stripped = part.strip()
        if not stripped:
            continue
        eq = stripped.find("=")
        m = re.match(r"[A-Za-z_]\w*", stripped)
        if m and (eq == -1 or m.end() <= eq):
            names.add(m.group(0))
    return names


def _declared_names(line):
    """Set of variable names declared on a given source line (heuristic)."""
    text = _strip_source_junk(line)
    if not text or text.lstrip().startswith("#"):
        return set()
    names = set()
    for m in DECL_FIRST_RE.finditer(text):
        names.add(m.group("name"))
        names.update(_continuation_names(text[m.end():]))
    return names


def payloads(responses, msg_types=("result", "notify", "console", "output")):
    # gdb/MI occasionally yields bare strings; ignore anything unstructured.
    return [
        r for r in responses
        if isinstance(r, dict) and r.get("type") in msg_types
    ]


class Tracer:
    def __init__(self, binary, input_path, max_steps):
        self.binary = binary
        self.input_path = input_path
        self.max_steps = max_steps
        # gdb inherits our stdout, so the inferior's output is redirected to a
        # file and read back once the program has finished.
        self.stdout_path = os.path.join(os.path.dirname(os.path.abspath(input_path)),
                                        "trace_stdout.txt")
        # The default 200ms per-command quiet wait dominates line tracing;
        # 20ms is a better latency/reliability balance for short MI exchanges.
        self.gdb = GdbController(
            command=["gdb", "--nx", "--quiet", "--interpreter=mi3"],
            time_to_check_for_additional_output_sec=0.02,
        )
        self.stdout_chunks = []
        self.exited = False
        self._command_token = 0
        self._pending_responses = []
        self._type_cache = {}
        self.current_function = ""
        # Source lines and, for each variable name, the source lines on which
        # that name is declared. Used to keep variables/data structures hidden
        # until the current execution line reaches their declaration (bug 1/2).
        self.source_lines = []
        self.decl_lines = {}
        self.indexable_names = set()  # index-addressable containers in scope


    def cmd(self, command, timeout=10):
        """Return the current command's output plus unrelated async records.

        Numeric MI tokens prevent a delayed result from being mistaken for the
        current one. Tokenless console text belongs to the next result boundary;
        notify/output records remain buffered in arrival order for the caller.
        """
        self._command_token += 1
        token = self._command_token
        deadline = time.monotonic() + timeout
        responses = self._pending_responses
        self._pending_responses = []

        def own_result_index():
            return next((
                i for i, r in enumerate(responses)
                if isinstance(r, dict) and r.get("type") == "result"
                and r.get("token") == token
            ), None)

        try:
            responses.extend(self.gdb.write(
                f"{token}{command}", timeout_sec=timeout
            ))
            own_index = own_result_index()
            while own_index is None:
                remaining = deadline - time.monotonic()
                if remaining <= 0:
                    self._pending_responses = responses
                    return []
                responses.extend(self.gdb.get_gdb_response(
                    timeout_sec=remaining
                ))
                own_index = own_result_index()
        except Exception:
            # A timed-out command may still finish later; retain everything so
            # its async output and stale result are handled by the next call.
            self._pending_responses = responses + self._pending_responses
            return []

        # Records after our result arrived later and belong to the next call.
        self._pending_responses = (
            responses[own_index + 1:] + self._pending_responses
        )
        unrelated, current, group = [], [], []
        for response in responses[:own_index + 1]:
            group.append(response)
            if not (isinstance(response, dict)
                    and response.get("type") == "result"):
                continue
            if response.get("token") == token:
                current = group
            else:
                # Stale console text and result payloads belong to the older
                # command; async records still need to reach the tracer loop.
                unrelated.extend(
                    item for item in group
                    if not isinstance(item, dict)
                    or item.get("type") not in ("console", "result")
                )
            group = []
        return unrelated + current

    def setup(self):
        self.cmd("-gdb-set confirm off")
        self.cmd("-gdb-set print pretty on")
        self.cmd("-enable-pretty-printing")
        self.cmd("-gdb-set print elements 64")
        self.cmd("-gdb-set print repeats 0")
        self.cmd("-file-exec-and-symbols %s" % self.binary)
        self.cmd('-interpreter-exec console "skip -gfi /usr/include/c++/*"')
        self.cmd("-break-insert main")
        self._load_source()
        # MI's -exec-run does not accept shell redirection; the console `run`
        # command does, and it is the only portable way to feed stdin.
        self.cmd(
            '-interpreter-exec console "run < %s > %s"'
            % (self.input_path, self.stdout_path),
            timeout=25,
        )

    # ---- source-line declaration tracking (Bug classes 1 & 2) -------------
    def _load_source(self):
        """Read the submitted source so we can map each variable to the line
        (or lines) on which it is declared. If it cannot be read (should not
        happen inside the sandbox), all variables remain unconditionally
        visible and tracing degrades gracefully to the old behaviour."""
        try:
            with open(USER_SOURCE, encoding="utf-8", errors="replace") as fh:
                self.source_lines = fh.read().splitlines()
        except OSError:
            self.source_lines = []
            return
        self.decl_lines = {}
        for lineno, line in enumerate(self.source_lines, start=1):  # 1-based
            for name in _declared_names(line):
                self.decl_lines.setdefault(name, []).append(lineno)

    def active_decl(self, name, line):
        """Nearest declaration line of `name` at or before `line`, or 0 if the
        variable is not yet declared at that source line. Unknown names (which
        the heuristic could not resolve) are treated as always visible."""
        lines = self.decl_lines.get(name)
        if not lines:
            return 0
        nearest = 0
        for d in lines:
            if line >= d >= nearest:
                nearest = d
        return nearest

    # ---- container rendering (Bug class 3) --------------------------------
    @staticmethod
    def _container_kind(vtype):
        """Classify an STL type as 'array' (indexable), 'map', 'set', 'stack'
        or 'seq' (queue/deque/list), or None if it is not a rendered data
        structure (e.g. an iterator — so we stop dumping raw iterator memory)."""
        t = vtype or ""
        if re.search(r"\b(?:std::)?(?:unordered_map|unordered_multimap|multimap|map)\b", t):
            return "map"
        if INDEXABLE_TYPE_RE.search(t):
            return "array"
        if re.search(r"\b(?:std::)?(?:unordered_set|unordered_multiset|multiset|set)\b", t):
            return "set"
        if re.search(r"\b(?:std::)?stack\b", t):
            return "stack"
        if re.search(r"\b(?:std::)?(?:queue|deque|list)\b", t):
            return "seq"
        return None

    @staticmethod
    def _split_top(inner):
        parts, depth, buf = [], 0, ""
        for ch in inner:
            if ch in "{[(":
                depth += 1
            elif ch in "}])":
                depth -= 1
            if ch == "," and depth == 0:
                parts.append(buf.strip())
                buf = ""
            else:
                buf += ch
        if buf.strip():
            parts.append(buf.strip())
        return parts

    def parse_container_raw(self, value, kind):
        """Turn a pretty-printed STL container back into a flat value list.
        Returns (values, keys-or-None, indexable). Maps keep their keys so the
        frontend can render key->value instead of a misleading index list."""
        value = value.strip()
        if not value or "<error" in value:
            return None
        body = None
        if value.startswith("{") and value.endswith("}"):
            body = value[1:-1]
        else:
            b = value.find("{")
            e = value.rfind("}")
            if b != -1 and e > b:
                body = value[b + 1:e]
        if body is None:
            # e.g. "std::unordered_map with 0 elements" (empty, no braces)
            if kind in ("map", "set", "stack", "seq"):
                return [], None, False
            return None
        items = self._split_top(body)
        if kind == "array":
            vals = [re.sub(r"^\[\d+\]\s*=\s*", "", p) for p in items]
            return vals, None, True
        if kind == "map":
            keys, vals = [], []
            for p in items:
                mm = re.match(r"\[(.*?)\]\s*=\s*(.*)$", p)
                if mm:
                    keys.append(mm.group(1).strip())
                    vals.append(mm.group(2).strip())
                else:
                    keys.append("?")
                    vals.append(p)
            return vals, keys, False
        # set / stack / queue / deque / list: ordered but not index-addressable
        vals = [re.sub(r"^\[\d+\]\s*=\s*", "", p) for p in items]
        return vals, None, False

    # ---- index highlighting (Bug class 4) ----------------------------------
    def eval_int(self, expr):
        """Safely evaluate a side-effect-free integer expression in the current
        frame. Returns None on any failure so a probe never disturbs tracing."""
        for r in payloads(self.cmd('-interpreter-exec console "print %s"' % expr)):
            p = r.get("payload")
            if isinstance(p, str):
                lines = p.strip().splitlines()
                if lines:
                    m = re.search(r"=\s*(-?\d+)\s*$", lines[-1])
                    if m:
                        return int(m.group(1))
        return None

    def array_accesses(self, line):
        """For the current source line, report which indexable containers are
        subscripted by an in-scope variable, e.g. `a[i]` -> {'array':'a',
        'index':3,'expr':'i'} so the frontend can highlight that slot."""
        if not (1 <= line <= len(self.source_lines)):
            return []
        src = self.source_lines[line - 1]
        cut = src.find("//")
        if cut != -1:
            src = src[:cut]
        out = []
        for m in re.finditer(
            r"\b([A-Za-z_]\w*)\s*\[\s*([A-Za-z_]\w*(?:\s*[+-]\s*\d+)?)\s*\]", src
        ):
            base, expr = m.group(1), m.group(2)
            if base not in self.indexable_names:
                continue
            if re.search(r"\+\+|--", expr):
                continue  # never evaluate anything with side effects
            val = self.eval_int(expr)
            if val is None:
                continue
            out.append({"array": base, "index": val, "expr": expr})
        return out

    # ---- state extraction -------------------------------------------------
    def frames(self, retries=1):
        out = []
        stack_seen = False
        for r in payloads(self.cmd("-stack-list-frames")):
            payload = r.get("payload")
            stack = payload.get("stack") if isinstance(payload, dict) else None
            if stack is None:
                continue
            stack_seen = True
            out = [
                {
                    "function": f.get("func", "??"),
                    "line": int(f["line"]) if f.get("line") else None,
                    "file": f.get("file"),
                }
                for f in stack
            ]
        # Retry a missing stack response, but trust a valid empty stack: it
        # means the inferior has exited rather than that an older stack won.
        if not stack_seen and retries > 0 and not self.exited:
            return self.frames(retries - 1)
        return out


    def locals_and_arrays(self, line):
        locs, arrays = [], []
        self.indexable_names = set()
        for r in payloads(self.cmd("-stack-list-variables --all-values")):
            payload = r.get("payload")
            variables = payload.get("variables") if isinstance(payload, dict) else None
            if variables is None:
                continue
            for v in variables:
                name = v.get("name")
                if not name or MAGIC_RE.match(name):
                    # skip empty and GCC's compiler-internal ("__for_*") vars
                    continue
                # Only reveal a variable once the cursor is at/after its
                # declaration/construction line (Bug classes 1 & 2).
                if name in self.decl_lines and self.active_decl(name, line) == 0:
                    continue
                raw = str(v.get("value", ""))
                value = raw if len(raw) <= MAX_VALUE_LEN else raw[:MAX_VALUE_LEN] + " ..."
                vtype = self.type_of(name)
                locs.append({"name": name, "type": vtype, "value": value})
                kind = self._container_kind(vtype)
                if kind is None:
                    continue
                parsed = self.parse_container_raw(raw, kind)
                if parsed is None:
                    continue
                vals, keys, indexable = parsed
                entry = {"name": name, "type": vtype, "values": vals,
                         "indexable": indexable}
                if keys is not None:
                    entry["keys"] = keys
                arrays.append(entry)
                if indexable:
                    self.indexable_names.add(name)
        return locs, arrays

    def type_of(self, name):
        """`whatis` via console, cached per (function, name) — one gdb round
        trip per distinct variable instead of three on every single step."""
        key = (self.current_function, name)
        if key in self._type_cache:
            return self._type_cache[key]
        vtype = ""
        for r in payloads(self.cmd('-interpreter-exec console "whatis %s"' % name)):
            p = r.get("payload")
            if isinstance(p, str) and p.strip().startswith("type ="):
                vtype = p.strip().replace("type = ", "").strip()
                break
        self._type_cache[key] = vtype
        return vtype

    @staticmethod
    def is_user_frame(frame):
        """Only the submitted file is interesting; everything else is STL."""
        f = frame.get("file") or ""
        return os.path.basename(f) == USER_SOURCE

    # ---- main loop --------------------------------------------------------
    def run(self):
        self.setup()
        steps = []
        truncated = False

        for i in range(self.max_steps):
            frames = self.frames()
            if not frames:
                self.exited = True
                break
            top = frames[0]
            if top["line"] is None or not self.is_user_frame(top):
                # library / no-debug-info frame (STL headers, libc): step out
                # instead of burning trace steps inside <vector> internals.
                self.cmd("-exec-finish", timeout=15)
                continue


            self.current_function = top["function"]
            locs, arrays = self.locals_and_arrays(top["line"])
            steps.append(
                {
                    "step": len(steps),
                    "line": top["line"],
                    "function": top["function"],
                    "locals": locs,
                    "stack": [
                        {"function": f["function"], "line": f["line"]}
                        for f in frames
                    ],
                    "arrays": arrays,
                    "array_accesses": self.array_accesses(top["line"]),
                }
            )

            responses = self.cmd("-exec-step", timeout=15)
            for r in responses:
                if r.get("type") == "output" and isinstance(r.get("payload"), str):
                    self.stdout_chunks.append(r["payload"])
                if r.get("type") == "notify" and r.get("message") in (
                    "thread-group-exited",
                    "exited-normally",
                ):
                    self.exited = True
                if r.get("type") == "notify" and r.get("message") == "stopped" and (
                    isinstance(r.get("payload"), dict)
                    and str(r["payload"].get("reason", "")).startswith("exited")
                ):
                    self.exited = True
            if self.exited:
                break
        else:
            truncated = True

        # Let the program finish so its full stdout lands in the redirect file.
        self.cmd("-exec-continue", timeout=15)
        try:
            self.gdb.exit()
        except Exception:
            pass

        try:
            with open(self.stdout_path, encoding="utf-8", errors="replace") as fh:
                program_stdout = fh.read()
        except OSError:
            program_stdout = "".join(self.stdout_chunks)

        return {
            "steps": steps,
            "truncated": truncated,
            "stdout": program_stdout,
        }



def main():
    binary, input_path, max_steps = sys.argv[1], sys.argv[2], int(sys.argv[3])
    try:
        result = Tracer(binary, input_path, max_steps).run()
    except Exception as exc:  # noqa: BLE001 - report to the API layer
        result = {"steps": [], "truncated": False, "stdout": "", "error": str(exc)}
    sys.stdout.write(json.dumps(result))


if __name__ == "__main__":
    main()
