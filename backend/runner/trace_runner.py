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

from pygdbmi.gdbcontroller import GdbController

MAX_VALUE_LEN = 400
USER_SOURCE = os.environ.get("CPJUDGE_USER_SOURCE", "main.cpp")
ARRAY_TYPE_RE = re.compile(r"(\[\d*\]|std::vector|std::array|\*)")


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
        self.gdb = GdbController(
            command=["gdb", "--nx", "--quiet", "--interpreter=mi3"]
        )
        self.stdout_chunks = []
        self.exited = False
        self._type_cache = {}
        self.current_function = ""


    def cmd(self, command, timeout=10):
        try:
            return self.gdb.write(command, timeout_sec=timeout)
        except Exception:
            return []

    def setup(self):
        self.cmd("-gdb-set confirm off")
        self.cmd("-gdb-set print pretty on")
        self.cmd("-enable-pretty-printing")
        self.cmd("-gdb-set print elements 64")
        self.cmd("-gdb-set print repeats 0")
        self.cmd("-file-exec-and-symbols %s" % self.binary)
        self.cmd('-interpreter-exec console "skip -gfi /usr/include/c++/*"')
        self.cmd("-break-insert main")
        # MI's -exec-run does not accept shell redirection; the console `run`
        # command does, and it is the only portable way to feed stdin.
        self.cmd(
            '-interpreter-exec console "run < %s > %s"'
            % (self.input_path, self.stdout_path),
            timeout=25,
        )

    # ---- state extraction -------------------------------------------------
    def frames(self, retries=1):
        out = []
        for r in payloads(self.cmd("-stack-list-frames")):
            payload = r.get("payload")
            stack = payload.get("stack") if isinstance(payload, dict) else None
            if not stack:
                continue
            for f in stack:
                out.append(
                    {
                        "function": f.get("func", "??"),
                        "line": int(f["line"]) if f.get("line") else None,
                        "file": f.get("file"),
                    }
                )
        # gdb/MI answers can lag behind by one exchange; retry before deciding
        # the inferior is gone.
        if not out and retries > 0 and not self.exited:
            return self.frames(retries - 1)
        return out


    def locals_and_arrays(self):
        locs, arrays = [], []
        for r in payloads(self.cmd("-stack-list-variables --all-values")):
            payload = r.get("payload")
            variables = payload.get("variables") if isinstance(payload, dict) else None
            if not variables:
                continue
            for v in variables:
                name = v.get("name")
                value = str(v.get("value", ""))
                if len(value) > MAX_VALUE_LEN:
                    value = value[:MAX_VALUE_LEN] + " ..."
                vtype = self.type_of(name)
                locs.append({"name": name, "type": vtype, "value": value})
                if ARRAY_TYPE_RE.search(vtype or "") or value.startswith("{"):
                    values = self.parse_container(value)
                    if values is not None:
                        arrays.append(
                            {"name": name, "type": vtype, "values": values}
                        )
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
    def parse_container(value):
        """Turn a gdb pretty-printed aggregate into a flat list of strings."""
        value = value.strip()
        if not (value.startswith("{") and value.endswith("}")):
            return None
        inner = value[1:-1].strip()
        if not inner:
            return []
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
        cleaned = []
        for p in parts:
            # strip "[0] = " style prefixes emitted by pretty-printers
            cleaned.append(re.sub(r"^\[\d+\]\s*=\s*", "", p))
        return cleaned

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
            locs, arrays = self.locals_and_arrays()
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
            with open(self.stdout_path) as fh:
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
