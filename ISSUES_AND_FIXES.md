# Code Compass — Issues & Fixes

A record of real bugs found and fixed in this project, as institutional memory.
Each entry is grounded in the **current code and git history** (commit messages,
`git log`), not in memory of the earlier conversation. Early commit messages are
terse ("Changes"), so where a commit is cited for a *reason*, I rely on the
well-documented fix commits (`93e9616`, `962216c`, `f054425`, `247448c`,
`91ba847`, `5478866`) and the code comments that fix each bug.

---

## 1. Fake / incomplete trace generation

**Symptom.** Early on, trace mode did not behave like a real step-through
debugger; it took a commit literally titled **"connect the gdb"** (`cbeacf2`)
to wire gdb in, followed by `0c18d36 "fix: trace bug"`, a crash fix
(`89fecca` "trace endpoint crashes with str object has no attribute get"), and
only then a `8202e57 "Verified backend judge & trace"`. The project README
codifies the guard: *"This is a real execution engine, not a toy interpreter …
Do not simulate or fake execution."*

**Root cause.** A trace path that returned a plausible-looking response without
genuinely executing the user's C++ under a debugger.

**Fix.** A real gdb-MI driver (`backend/runner/trace_runner.py`) that steps the
compiled binary and extracts real locals/stack/arrays, plus `test_tracer.py`
which asserts on real gdb behavior (recursion depth, declaration hiding,
shadowing, index accesses).

**Why it was hard to catch.** A fake path looks fine in a code review — nothing
in the response shape signals "not real" — so it can pass for several rounds
until someone checks that the values change in ways only real execution would
produce. The lesson is baked into the README and into tests that sample actual
gdb output.

---

## 2. Declaration-order visibility bug

**Symptom.** A variable declared partway through a function appeared in trace
steps *before* its declaration line.

**Root cause.** The tracer sampled whatever gdb reported without reconciling it
against where in the source the variable was actually declared.

**Fix.** `trace_runner.py` now scans the submitted source for declarations
(`_declared_names` + `_continuation_names`, a heuristic, not a full parser),
maps each name to its declaration line(s), and hides a name until the current
line reaches its declaration (`active_decl`). Regression:
`test_variable_hidden_before_its_declaration_line`.

**Why it was hard to catch.** It only shows when you step in the *right* order —
pass the tests in a lucky order and the symptom hides. Only real gdb stepping
from the start exposed it.

---

## 3. Variable shadowing bug

**Symptom.** Two loops reusing the same name (`for (int i …) { … }` twice)
could show leftover values from the first loop in the second loop's samples.

**Root cause.** A name was tracked as a single declaration point, so a later
block reusing the name could inherit stale state.

**Fix.** Names are tracked as **sets of declaration lines**, and the tracer
reconciles each sample against the nearest at-or-before declaration.
Regression: `test_shadowed_loop_variable_does_not_inherit_state`, which samples
**both** loop bodies and asserts only each loop's own values.

**Why it was hard to catch.** At a just-entered loop header gdb honestly reports
whatever uninitialized memory the variable holds, so any naive assertion on the
header line is non-deterministic. The test asserts on body lines only — a
subtlety that only emerged from actually running gdb.

---

## 4. Docker `-i` stdin bug (the "garbage value" class)

**Symptom.** Programs reading stdin produced garbage or wrong results:
`sum-two` returned garbage, `factorial-recursive` returned `0`, and
`fib-recursive` hung (SIGKILL/TLE). Directly documented in commit `93e9616`.

**Root cause.** The judge path invoked `docker run` **without `-i`**, so Docker
never attached the container's stdin; `cin`/`getline` hit EOF immediately,
leaving variables at uninitialized values. The *trace* path worked because it
feeds input via `gdb run < file`, which masked the bug.

**Fix.** Add `-i` to `_docker(...)` (`sandbox.py`) and cap custom-problem inline
tests (max 10, 1000 chars/field) with a clean `400` instead of crashing /
flooding. Regressions: `test_stdin_reaches_sandboxed_program` (a real echo
program under Docker) plus the 13 built-ins judge-AC test.

**Why it was hard to catch.** The symptom is a **garbage/uninitialized-looking
value**, easy to dismiss as a "wrong test case" or "flaky". And the trace path
working made the judge-path failure look like a judge-only oddity rather than a
---

## 5. Request-body reflection leak

**Symptom.** Submitting an oversized body could cause the backend to **echo the
entire payload back** in an error response (a leak of user data/storage).

**Root cause.** Neither uvicorn nor FastAPI imposes a request-body limit by
default; a multi-hundred-MB body was fully buffered before Pydantic rejected it,
and its 422 detail echoed the payload.

**Fix.** `BodyLimitMiddleware` (`backend/app/main.py`) rejects bodies over
`CPJUDGE_MAX_BODY_BYTES` (default 1 MB) with `413` **before** buffering —
declared `Content-Length` upfront, and counted-as-it-streams for chunked bodies,
cutting off the response before any payload is reflected. Regression:
`test_oversized_body_413_without_payload_reflection` (guards the sentinel never
appears in the response).

**Why it was hard to catch.** The leak only appears on *huge* bodies, which
aren't exercised by happy-path tests; and the fix (a 413) has to happen at the
ASGI/middleware layer, not in a route handler.

---

## 6. `expected: null` crash

**Symptom.** A custom test that omitted `expected` crashed the judge with a raw
`500` (`normalize(None)` TypeError).

**Root cause.** `_judge` called `normalize(test["expected"])` unconditionally;
a missing/`null` `expected` reached that call as `None`.

**Fix.** `_validate_custom_tests` (in `main.py`) normalizes absent
`input`/`expected` to `""` and stores it, and range-checks optional
`time_limit_ms`/`memory_mb` (a non-numeric value previously also crashed with an
unhandled TypeError → `500`). Regressions: `test_missing_expected_…` (stubbed)
and `test_custom_null_expected_…` (real Docker path).

**Why it was hard to catch.** It only triggers with **hand-authored custom
tests** that omit a field — the built-in problems always provide `expected`, so
the normal path never hit it. The code comment admits it: *"Absent/None means
empty (valid) — but actually store that, or the judge later calls
normalize(None) and 500s."*

---

## 7. Misreported `RE` from a bad timeout flag

**Symptom.** A program that hit its time limit could be classified as
**Runtime Error** instead of **Time Limit Exceeded**.

**Root cause.** When a process is killed on timeout, GNU `timeout` exits with
`124` (or `137` after `SIGKILL`). If those codes are treated as ordinary
non-zero exits, the judge maps them to `RE` instead of `TLE`.

**Fix.** `run_binary` (`sandbox.py`) runs the program as
`timeout -s KILL <limit> ./prog` and maps `returncode in (124, 137)` to
`timed_out → TLE`. Regressions: `test_every_verdict_is_http_200`
(`RunResult(137, …, timed_out=True) → TLE`) and the real-Docker
`test_infinite_loop_times_out` (asserts TLE).

**Why it was hard to catch.** It only shows under a genuinely *timed-out* run,
which a normal test never attempts. You must run an infinite loop to observe the
wrong classification.

---

## 8. Local-mode double-gate security fix — implemented, verified, then **lost**

> The process lesson, not just a code bug.

**Symptom / history.** The rule *"`CPJUDGE_SANDBOX=local` may only execute when
`ALLOW_UNSANDBOXED_LOCAL_EXECUTION=true` is also set"* was implemented and
verified with real HTTP evidence, but was **never committed**. `git log -S
ALLOW_UNSANDBOXED_LOCAL_EXECUTION` showed the old fix existed **only in Cline
checkpoint commits, never in real history** — a later test suite (`247448c`)
surfaced it as a strict `xfail` ("known gap: local-mode double gate is not
implemented"). In between, `CPJUDGE_SANDBOX=local` ran untrusted code on the
host **with no second gate**.

**Root cause.** The work was done, proven live, and left in the working tree —
then wiped without a commit. The fix for that is **process**, not code.

**Fix.**
1. Re-implemented `_ensure_local_allowed()` → `SandboxError` → `503` for any
   sandboxed op (compile/run/trace) in local mode without the opt-in, plus a
   loud `!!!!` startup banner when armed (`91ba847`).
2. **Committed immediately** after verification (`91ba847 fix(sandbox): restore
   local-mode double gate`), with the strict-xfail test promoted to a real green
   test (`test_local_mode_refuses_without_explicit_opt_in`).

**Why it was hard to catch.** It looked done (it was verified live), so nothing
flagged it as missing until a test specifically asked for the behavior.
---

## 9. (Bonus) Docker disappearing between compile and run → raw 500

**Symptom.** If the `docker` binary vanished *between* the compile and run steps
of one submission (e.g. Docker uninstalled mid-request), the run step raised an
uncaught `FileNotFoundError` → **500** instead of the `503` used everywhere
else.

**Root cause.** `run_binary`/`trace_binary` didn't translate the missing-binary
`FileNotFoundError` into `SandboxError`.

**Fix.** Both now raise the structured `SandboxError("…Docker is required")` so
the handler returns `503` (`91ba847`). Regression:
`test_run_step_docker_disappearing_returns_503` (mocks docker to fail
specifically at run time).

**Why it was hard to catch.** The window (binary disappears mid-request) is
nearly impossible to hit naturally; it required mocking docker to fail *at run
time only*.

---

## Patterns to watch for

- **A fix that looks correct in code must be verified against a live, real
  execution path before being trusted** (fake trace; timeout flag).
- **Commit security fixes immediately — never leave them in the working tree.**
  The double-gate fix was implemented and verified, then silently lost because
  it wasn't committed. If something is security-critical, commit it as soon as
  it passes a real check.
- **When the symptom is a garbage / uninitialized-looking value, suspect
  stdin/input wiring first** (the `-i` bug).
- **A code path that works in one mode can mask a bug in a sibling mode** (the
  trace path's `gdb run < file` hid the judge path's missing `-i`).
- **Test only what real execution actually guarantees** — sample loop *body*
  lines, not header lines where gdb reports uninitialized memory (shadowing).
- **Bugs that only appear on unusual inputs (hand-authored custom tests, huge
  bodies, timed-out runs) need explicit regression tests to be caught at all**
  (`expected: null`, body-reflection, TLE-vs-RE).
- **Image staleness is real**: the sandbox image bakes `trace_runner.py` at
  build time, so a code change is invisible until the image is rebuilt with
  `--no-cache`.
plumbing bug.