# Debug Insights test pack

This is a replacement pack authored for the requested end-to-end verification
because the previously referenced user pack was not present in the repository.
Cases cover the same A–D categories described in the task. Backend calls use
the real API and Docker runner; Group D requires a browser.

## Group A — visible failing tests with sanitizer findings

For each case, submit to `sum-two`, then diagnose using the first failing
visible input (`2 3`). The intentionally wrong arithmetic makes the judge
verdict WA while the out-of-bounds access exercises diagnosis.

### A1 — local array index past the end

```cpp
#include <iostream>
int main() {
    int a, b;
    std::cin >> a >> b;
    int values[2] = {};
    values[2] = a;
    std::cout << a - b << '\n';
}
```

Expected: WA; `index-out-of-bounds`; finding line present at line 6.

### A2 — vector index past the end

```cpp
#include <iostream>
#include <vector>
int main() {
    int a, b;
    std::cin >> a >> b;
    std::vector<int> values(1);
    values[1] = a;
    std::cout << a - b << '\n';
}
```

Expected: WA; `vector-out-of-range`. The line may be absent because the
libstdc++ assertion text does not always include a user source location.

## Group B — no finding, runtime error, timeout, and hidden-only failure

### B1 — clean exit with wrong answer

```cpp
#include <iostream>
int main() { int a, b; std::cin >> a >> b; std::cout << a - b << '\n'; }
```

Expected: WA; finding null; exit code 0; no line. UI says no sanitizer error
was detected on this input and explicitly says this does not prove correctness.

### B2 — nonzero exit with no identified sanitizer cause

```cpp
int main() { return 2; }
```

Expected: RE; finding null; exit code 2; no line. UI describes an error with an
unknown cause.

### B3 — infinite run

```cpp
int main() { for (;;) {} }
```

Expected: TLE; finding null; timed out; no line. UI says the diagnostic run
exceeded its time limit.

### B4 — failure only on the hidden `sum-two` test

```cpp
#include <iostream>
int main() {
    int a, b;
    std::cin >> a >> b;
    if (a == 1000000 && b == 2000000) std::cout << 0 << '\n';
    else std::cout << a + b << '\n';
}
```

Expected: WA only on the hidden test. The submission response must redact its
input, expected output, and actual output. There is no failing visible input
to diagnose; the UI may offer diagnosis for user supplied custom input, but
must never send the hidden test input.

## Group C — trace insights and false-positive traps

Call `POST /api/trace` and inspect `insights`.

### C1 — unchanged state in a loop

```cpp
#include <iostream>
int main() {
    int i = 0;
    while (true) {
        std::cout << i;
        i = 0;
    }
}
```

Expected: `infinite-loop`, confirmed, with a source line.

### C2 — runaway recursion

```cpp
void descend() {
    descend();
}
int main() {
    descend();
}
```

Expected: `runaway-recursion`, possible, with a source line and no
`infinite-loop` finding.

### C3 — input loop false-positive trap

```cpp
#include <iostream>
int main() { int value; while (std::cin >> value) {} }
```

Input: `1 2\n`. Expected: no `infinite-loop` insight; the repeated cycle
contains a stdin read.

### C4 — bounded array traversal false-positive trap

```cpp
#include <iostream>
int main() {
    int values[2] = {1, 2};
    int sum = 0;
    for (int i = 0; i < 2; ++i) sum += values[i];
    std::cout << sum << '\n';
}
```

Expected: no `out-of-bounds-access` insight.

## Group D — browser checks

These checks require the UI and a browser. Confirm the wording for B1, B2, and
B3, and confirm B4 shows the hidden-test notice without revealing or sending
the hidden input. If no browser is available, mark these checks “needs a
human.”
