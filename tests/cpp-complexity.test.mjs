import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import ts from "typescript";

const source = await readFile(
  new URL("../src/shared/lib/cpp-complexity.ts", import.meta.url),
  "utf8",
);
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const { estimateCppComplexity: estimate } = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);

const run = (body) =>
  estimate(`#include <bits/stdc++.h>\nusing namespace std;\nint main() { ${body} }`);
function expect(body, time, space) {
  const result = run(body);
  assert.equal(result.time, time, JSON.stringify(result));
  assert.equal(result.space, space, JSON.stringify(result));
}

test("linear, nested and independent input sizes", () => {
  expect("int n; cin >> n; for(int i=0;i<n;i++) cout<<i;", "O(n)", "O(1)");
  expect("int n; cin >> n; for(int i=0;i<n;i++) for(int j=0;j<n;j++) cout<<j;", "O(n^2)", "O(1)");
  expect(
    "int n,m; cin>>n>>m; for(int i=0;i<n;i++) for(int j=0;j<m;j++) cout<<j;",
    "O(m · n)",
    "O(1)",
  );
});
test("logarithmic and decreasing loops", () => {
  expect("int n; cin>>n; for(int i=1;i<n;i*=2) cout<<i;", "O(log(n))", "O(1)");
  expect("int n; cin>>n; while(n>0){n/=2;}", "O(log(n))", "O(1)");
  expect("int n; cin>>n; for(int i=n;i>0;i--) cout<<i;", "O(n)", "O(1)");
});
test("binary search with strict and inclusive bounds", () => {
  expect(
    `int n; cin >> n; int left = 1, right = n;
     while (left < right) {
       int mid = left + (right - left) / 2;
       if (mid * mid < n) left = mid + 1;
       else right = mid;
     }
     cout << left;`,
    "O(log(n))",
    "O(1)",
  );
  expect(
    `int n, target; cin >> n >> target; vector<int> a(n);
     int l = 0, r = n - 1;
     while (l <= r) {
       int mid = (l + r) / 2;
       if (a[mid] == target) return mid;
       if (a[mid] < target) { l = mid + 1; }
       else { r = mid - 1; }
     }`,
    "O(n)",
    "O(n)",
  );
});
test("binary search in a for loop with an empty update", () => {
  expect(
    "int n; cin>>n; for(int l=0,r=n-1;l<=r;){int m=(l+r)>>1; if(m<n) l=m+1; else r=m-1;}",
    "O(log(n))",
    "O(1)",
  );
});
test("the reported binary-search example runs and receives an estimate", async () => {
  const interpreter = await readFile(
    new URL("../src/shared/lib/cpp-interpreter.ts", import.meta.url),
    "utf8",
  );
  const js = ts.transpileModule(interpreter, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const { judgeCode, traceCode } = await import(
    `data:text/javascript;base64,${Buffer.from(js).toString("base64")}`
  );
  const code = `#include <bits/stdc++.h>
    using namespace std;
    int main() {
      int n; cin >> n;
      int left = 1, right = n;
      while (left < right) {
        int mid = left + (right - left) / 2;
        if (mid * mid < n) left = mid + 1;
        else right = mid;
      }
      cout << left << '\\n';
      return 0;
    }`;
  assert.equal(judgeCode(code, [{ input: "25\n", expected: "5\n" }]).verdict, "AC");
  const trace = traceCode(code, "25\n");
  assert.equal(trace.stdout, "5\n");
  assert.ok(trace.steps.length > 0);
  assert.equal(estimate(code).time, "O(log(n))");
  assert.equal(estimate(code).space, "O(1)");
});
test("vector sizes and range loops", () => {
  expect(
    "int n; cin>>n; vector<int> a(n); for(int i=0;i<a.size();i++) cout<<a[i];",
    "O(n)",
    "O(n)",
  );
  expect("int n; cin>>n; vector<int> a(n); for(auto x:a) cout<<x;", "O(n)", "O(n)");
  expect(
    "int n; cin>>n; vector<int> a; for(int i=0;i<n;i++) a.push_back(i); for(auto x:a) cout<<x;",
    "O(n)",
    "O(n)",
  );
});
test("square-root bounds and branching recursion", () => {
  expect("int n; cin>>n; for(int i=1;i*i<=n;i++) cout<<i;", "O(sqrt(n))", "O(1)");
  const fibonacci = estimate(
    "int fib(int n){if(n<=1)return n;return fib(n-1)+fib(n-2);} int main(){int n;cin>>n;cout<<fib(n);}",
  );
  assert.equal(fibonacci.time, "O(φ^n)");
  assert.equal(fibonacci.space, "O(n)");
  const balanced = estimate(
    "int f(int n){if(n<=1)return 1;return f(n/2)+f(n/2);} int main(){int n;cin>>n;cout<<f(n);}",
  );
  assert.equal(balanced.time, "O(n)");
  assert.equal(balanced.space, "O(log(n))");
});
test("allocation, growth and sorting", () => {
  expect("int n; cin>>n; vector<int> a(n); sort(a.begin(),a.end());", "O(log(n) · n)", "O(n)");
  expect("int n; cin>>n; vector<int> a; for(int i=0;i<n;i++) a.push_back(i);", "O(n)", "O(n)");
  expect("int n,m; cin>>n>>m; int a[n][m];", "O(1)", "O(m · n)");
});
test("direct recursion includes stack space", () => {
  const result = estimate(
    "int f(int n){if(n<=1)return 1;return n*f(n-1);} int main(){int n;cin>>n;cout<<f(n);}",
  );
  assert.equal(result.time, "O(n)");
  assert.equal(result.space, "O(n)");
  const half = estimate(
    "int f(int n){if(n<=1)return 1;return f(n/2);} int main(){int n;cin>>n;cout<<f(n);}",
  );
  assert.equal(half.time, "O(log(n))");
  assert.equal(half.space, "O(log(n))");
});
test("unsupported or unbounded constructs remain unknown", () => {
  for (const source of [
    "int main(){while(true){}}",
    "int main(){for(int i=0;i<10;i--) {}}",
    "int f(int n){return f(n-1)+f(n-2);} int main(){f(10);}",
    "int main(){map<int,int> m; m[1]=2;}",
    "#define N 20\nint main(){}",
    "int main(){vector<vector<int>> a(3, vector<int>(4));}",
  ]) {
    const result = estimate(source);
    assert.equal(result.time, null, source);
    assert.equal(result.space, null, source);
    assert.ok(result.notes.length, source);
  }
});
