"""Request builders and C++ snippets shared by the test modules."""


def custom_body(code, tests, problem_id="custom-tests", **extra):
    """Body for a custom inline problem (needs the `custom-` prefix)."""
    body = {"code": code, "problem_id": problem_id, "starter": code, "tests": tests}
    body.update(extra)
    return body


def submit(client, code, problem_id, **extra):
    return client.post(
        "/api/submissions",
        json={"code": code, "problem_id": problem_id, **extra},
    )


def trace(client, code, input_data="", max_steps=2000):
    return client.post(
        "/api/trace",
        json={"code": code, "input": input_data, "max_steps": max_steps},
    )


# A program that can only pass if stdin actually reaches the sandboxed
# process (regression for stdin that was silently dropped on its way into
# the container).
ECHO_STDIN = """#include <bits/stdc++.h>
using namespace std;
int main() {
    string line;
    while (getline(cin, line)) cout << line << '\\n';
    return 0;
}
"""

SUM_TWO = """#include <bits/stdc++.h>
using namespace std;
int main() { int a, b; cin >> a >> b; cout << a + b << endl; }
"""

NO_OUTPUT = "int main() { return 0; }\n"

COMPILE_ERROR = "int main() { this is not C++ }"

INFINITE_LOOP = "int main() { for (;;) {} }\n"

NONZERO_EXIT = "int main() { return 7; }\n"
