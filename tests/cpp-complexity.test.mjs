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
