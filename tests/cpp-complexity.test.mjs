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
test("ordered, hashed and priority containers", () => {
  expect("int n;cin>>n;map<int,int> m;for(int i=0;i<n;i++)m[i]++;", "O(log(n) · n)", "O(n)");
  expect(
    "int n;cin>>n;set<int> s;for(int i=0;i<n;i++)s.insert(i);for(int i=0;i<n;i++)s.find(i);",
    "O(log(n) · n)",
    "O(n)",
  );
  const hashed = run("int n;cin>>n;unordered_map<int,int> m;for(int i=0;i<n;i++)m[i]++;");
  assert.equal(hashed.time, "O(n^2)");
  assert.equal(hashed.space, "O(n)");
  assert.ok(hashed.notes.some((note) => note.includes("worst-case")));
  expect(
    "int n;cin>>n;priority_queue<int> q;for(int i=0;i<n;i++)q.push(i);while(!q.empty())q.pop();",
    "O(log(n) · n)",
    "O(n)",
  );
  expect(
    "int n;cin>>n;priority_queue<int> q;for(int i=0;i<n;i++)q.push(i);while(q.size()>0)q.pop();",
    "O(log(n) · n)",
    "O(n)",
  );
});
test("multidimensional vectors and STL algorithms", () => {
  expect(
    "int n,m;cin>>n>>m;vector<vector<int>> a(n,vector<int>(m));sort(a.begin(),a.end());",
    "O(log(n) · m · n)",
    "O(m · n)",
  );
  expect("int n,m;cin>>n>>m;vector<vector<int>> a(n,vector<int>(m));", "O(m · n)", "O(m · n)");
  expect(
    "int n,m,k;cin>>n>>m>>k;vector<vector<vector<int>>> a(n,vector<vector<int>>(m,vector<int>(k)));",
    "O(k · m · n)",
    "O(k · m · n)",
  );
  expect(
    "int n,m;cin>>n>>m;vector<vector<int>> a(n);for(auto& row:a)row.resize(m);",
    "O(m · n)",
    "O(m · n)",
  );
  expect(
    "int n,m;cin>>n>>m;vector<vector<int>> a(n,vector<int>(m));for(int i=0;i<n;i++)for(int j=0;j<a[i].size();j++)cout<<a[i][j];",
    "O(m · n)",
    "O(m · n)",
  );
  expect("int n;cin>>n;vector<int> a(n);lower_bound(a.begin(),a.end(),4);", "O(n)", "O(n)");
  expect(
    "int n;cin>>n;list<int> a;for(int i=0;i<n;i++)a.push_back(i);a.sort();",
    "O(log(n) · n)",
    "O(n)",
  );
});
test("container parameters and balanced interval recursion", () => {
  const add = estimate(
    "void add(set<int>& s,int x){s.insert(x);} int main(){int n;cin>>n;set<int> s;for(int i=0;i<n;i++)add(s,i);}",
  );
  assert.equal(add.time, "O(log(n) · n)");
  assert.equal(add.space, "O(n)");
  const merge = estimate(`void f(vector<int>& a,int l,int r){
    if(l>=r)return;int m=(l+r)/2;f(a,l,m);f(a,m+1,r);
    for(int i=l;i<=r;i++)a[i]++;
  } int main(){int n;cin>>n;vector<int> a(n);f(a,0,n-1);}`);
  assert.equal(merge.time, "O(log(n) · n)");
  assert.equal(merge.space, "O(n)");
  const recursive = estimate(
    "int f(vector<int>& a,int n){if(n<=1)return 1;return f(a,n/2);} int main(){int n;cin>>n;vector<int> a(n);f(a,n);}",
  );
  assert.equal(recursive.time, "O(n)");
  assert.equal(recursive.space, "O(n)");
});
test("breadth-first and depth-first graph traversal", () => {
  const setup = `vector<vector<int>> adj; vector<int> vis;
    void build(int n,int m) {
      adj.resize(n);vis.resize(n);
      for(int i=0;i<m;i++){int u,v;cin>>u>>v;adj[u].push_back(v);}
    }`;
  const bfs = estimate(`${setup}
    int main(){int n,m;cin>>n>>m;build(n,m);
      queue<int> q;q.push(0);vis[0]=1;
      while(!q.empty()){int u=q.front();q.pop();
        for(int v:adj[u]){if(!vis[v]){vis[v]=1;q.push(v);}}
      }
    }`);
  assert.equal(bfs.time, "O(n + m)", JSON.stringify(bfs));
  assert.equal(bfs.space, "O(n + m)", JSON.stringify(bfs));
  const dfs = estimate(`${setup}
    void dfs(int u){vis[u]=1;for(int v:adj[u])if(!vis[v])dfs(v);}
    int main(){int n,m;cin>>n>>m;build(n,m);
      for(int i=0;i<n;i++)if(!vis[i])dfs(i);
    }`);
  assert.equal(dfs.time, "O(n + m)", JSON.stringify(dfs));
  assert.equal(dfs.space, "O(n + m)", JSON.stringify(dfs));
  const tree = estimate(`void dfs(int u,int p,vector<vector<int>>& adj){
    for(int v:adj[u])if(v!=p)dfs(v,u,adj);
  }int main(){int n,m;cin>>n>>m;vector<vector<int>> adj(n);
    for(int i=0;i<m;i++){int u,v;cin>>u>>v;adj[u].push_back(v);}
    dfs(0,-1,adj);
  }`);
  assert.equal(tree.time, "O(n + m)", JSON.stringify(tree));
  assert.ok(tree.notes.some((note) => note.includes("acyclic")));
});
test("one- and two-dimensional memoization", () => {
  const fib = estimate(`vector<int> dp;
    int f(int n){if(n<=1)return n;if(dp[n]!=-1)return dp[n];
      return dp[n]=f(n-1)+f(n-2);}
    int main(){int n;cin>>n;dp.assign(n+1,-1);cout<<f(n);}`);
  assert.equal(fib.time, "O(n)");
  assert.equal(fib.space, "O(n)");
  const table = estimate(`int n,W;vector<vector<int>> dp;
    int solve(int i,int w){if(i==n)return 0;if(dp[i][w]!=-1)return dp[i][w];
      return dp[i][w]=min(solve(i+1,w),solve(i+1,w-1));}
    int main(){cin>>n>>W;dp.assign(n,vector<int>(W+1,-1));cout<<solve(0,W);}`);
  assert.equal(table.time, "O(n · W)", JSON.stringify(table));
  assert.equal(table.space, "O(n · W)", JSON.stringify(table));
});
test("bounded mutual recursion", () => {
  const parity = estimate(`bool odd(int n);bool even(int n){if(n==0)return true;return odd(n-1);}
    bool odd(int n){if(n==0)return false;return even(n-1);}
    int main(){int n;cin>>n;cout<<even(n);}`);
  assert.equal(parity.time, "O(n)", JSON.stringify(parity));
  assert.equal(parity.space, "O(n)");
  const half = estimate(`int b(int n);int a(int n){if(n<=1)return 0;return b(n/2);}
    int b(int n){if(n<=1)return 0;return a(n/2);}
    int main(){int n;cin>>n;cout<<a(n);}`);
  assert.equal(half.time, "O(log(n))", JSON.stringify(half));
  assert.equal(half.space, "O(log(n))");
});
test("stateless classes, captured lambdas and custom comparators", () => {
  const solver = estimate(`class Solver{public:int f(int n){
    int s=0;for(int i=0;i<n;i++)s+=i;return s;}};
    int main(){int n;cin>>n;Solver s;cout<<s.f(n);}`);
  assert.equal(solver.time, "O(n)");
  assert.equal(solver.space, "O(1)");
  const comparator = run(`int n;cin>>n;vector<int> a(n);
    auto cmp=[&](int x,int y){for(int i=0;i<n;i++)cout<<i;return x>y;};
    sort(a.begin(),a.end(),cmp);`);
  assert.equal(comparator.time, "O(log(n) · n^2)", JSON.stringify(comparator));
  assert.equal(comparator.space, "O(n)");
  const recursive = estimate(`int main(){int n;cin>>n;
    function<int(int)> f=[&](int x){if(x<=1)return x;return f(x-1);};
    cout<<f(n);}`);
  assert.equal(recursive.time, "O(n)", JSON.stringify(recursive));
  assert.equal(recursive.space, "O(n)", JSON.stringify(recursive));
});
test("linked-list traversal and tree recursion", () => {
  const list = estimate(`struct Node{int val;Node* next;};
    int main(){int n;cin>>n;Node* head=nullptr;
      for(int i=0;i<n;i++){Node* p=new Node;p->next=head;head=p;}
      for(Node* p=head;p!=nullptr;p=p->next)cout<<p->val;}`);
  assert.equal(list.time, "O(n)", JSON.stringify(list));
  assert.equal(list.space, "O(n)", JSON.stringify(list));
  const tree = estimate(`struct Node{int val;Node* left;Node* right;};
    void dfs(Node* p){if(!p)return;dfs(p->left);dfs(p->right);}
    int main(){Node* root=new Node;dfs(root);}`);
  assert.equal(tree.time, "O(1)", JSON.stringify(tree));
  assert.equal(tree.space, "O(h)", JSON.stringify(tree));
});
test("unsupported or unbounded constructs remain unknown", () => {
  for (const source of [
    "int main(){while(true){}}",
    "int main(){for(int i=0;i<10;i--) {}}",
    "int f(int n){return f(n-1)+f(n-2);} int main(){f(10);}",
    "#define N 20\nint main(){}",
    "int main(){vector<vector<int>> a(3, unknown());}",
    "class Solver{int state;public:int f(){return state;}};int main(){Solver s;}",
    "int main(){int* p=new int[10];delete[] p;}",
  ]) {
    const result = estimate(source);
    assert.equal(result.time, null, source);
    assert.equal(result.space, null, source);
    assert.ok(result.notes.length, source);
  }
});
