/** Conservative, source-based growth estimates for the C++ subset used in the editor. */
export interface ComplexityEstimate {
  time: string | null;
  space: string | null;
  notes: string[];
}

// A sum of products. Each factor is an input size or its logarithm.
// null means that the growth could not be established.
type Growth = Map<string, number>[] | null;
type Env = Map<string, Growth>;
const containerKinds = [
  "vector",
  "deque",
  "list",
  "map",
  "set",
  "unordered_map",
  "unordered_set",
  "priority_queue",
] as const;
type ContainerKind = (typeof containerKinds)[number];
function containerKind(env: Env, name: string): ContainerKind | undefined {
  return containerKinds.find((kind) => env.has(`kind:${kind}:${name}`));
}
function templateEnd(tokens: Token[], start: number): number {
  let depth = 0;
  for (let i = start; i < tokens.length; i++) {
    if (tokens[i] === "<") depth++;
    else if (tokens[i] === ">") depth--;
    else if (tokens[i] === ">>") depth -= 2;
    if (depth === 0) return i;
    if (depth < 0) break;
  }
  throw new Error("Unbalanced template");
}
interface ContainerDeclaration {
  kind: ContainerKind;
  name: string;
  size: Growth;
  storage: Growth;
  time: Growth;
  elementSize?: Growth;
  elementStorage?: Growth;
}
function containerDeclaration(stmt: Token[], env: Env): ContainerDeclaration | null {
  let start = 0;
  while (["const", "static", "std", "::"].includes(stmt[start]!)) start++;
  const kind = stmt[start] as ContainerKind;
  if (!containerKinds.includes(kind) || stmt[start + 1] !== "<") return null;
  const end = templateEnd(stmt, start + 1);
  const name = stmt[end + 1];
  if (!identifier(name)) return null;
  const init = stmt.slice(end + 2);
  let size: Growth = constant();
  let storage: Growth = constant();
  let time: Growth = constant();
  let elementSize: Growth | undefined;
  let elementStorage: Growth | undefined;
  const nested = stmt.slice(start + 2, end).includes("vector");
  if (nested && kind !== "vector")
    return { kind, name, size: null, storage: null, time: null, elementSize: null };
  if (init[0] === "(" && ["vector", "deque", "list"].includes(kind)) {
    const args = split(init.slice(1, closeAt(init, 0)), ",");
    size = expression(args[0] ?? [], env);
    storage = sum(storage, size);
    time = sum(time, size);
    if (nested) {
      const child = args[1] ?? [];
      if (!child.length && ["vector", "deque", "list"].includes(kind)) {
        return { kind, name, size, storage, time, elementSize: constant() };
      }
      const vector = child.indexOf("vector");
      if (vector < 0 || !child.includes("("))
        return { kind, name, size: null, storage: null, time: null, elementSize: null };
      const childTypeEnd = templateEnd(child, vector + 1);
      const childDeclaration = containerDeclaration(
        [...child.slice(vector, childTypeEnd + 1), "__element", ...child.slice(childTypeEnd + 1)],
        env,
      );
      elementSize = childDeclaration?.size ?? null;
      const childStorage = childDeclaration?.storage ?? null;
      elementStorage = childStorage;
      storage = sum(storage, sum(childStorage, product(size, childStorage)));
      time = sum(time, storage);
    }
  } else if (init[0] === "=" && identifier(init[1])) {
    size = env.get(`size:${init[1]}`) ?? null;
    storage = sum(storage, size);
    time = sum(time, size);
  } else if (init.length || nested) {
    if (init.length && init[0] !== "{")
      return { kind, name, size: null, storage: null, time: null, elementSize: null };
    if (nested) return { kind, name, size: null, storage: null, time: null, elementSize: null };
  }
  return elementSize === undefined
    ? { kind, name, size, storage, time }
    : {
        kind,
        name,
        size,
        storage,
        time,
        elementSize,
        elementStorage: elementStorage === undefined ? constant() : elementStorage,
      };
}
const constant = (): Growth => [new Map()];
const factor = (name: string): Growth => [new Map([[name, 1]])];
const covers = (a: Map<string, number>, b: Map<string, number>) =>
  [...b].every(([key, power]) => {
    if ((a.get(key) ?? 0) >= power) return true;
    const log = /^log\((.+)\)$/.exec(key);
    return !!log && (a.get(log[1]!) ?? 0) > (b.get(log[1]!) ?? 0);
  });
function simplify(terms: Map<string, number>[]): Growth {
  const result: Map<string, number>[] = [];
  for (const term of terms) {
    if (result.some((other) => covers(other, term))) continue;
    for (let i = result.length - 1; i >= 0; i--) {
      if (covers(term, result[i]!)) result.splice(i, 1);
    }
    result.push(term);
    if (result.length > 32) return null;
  }
  return result;
}
function sum(a: Growth, b: Growth): Growth {
  return a && b ? simplify([...a, ...b]) : null;
}
function product(a: Growth, b: Growth): Growth {
  if (!a || !b) return null;
  const terms: Map<string, number>[] = [];
  for (const x of a)
    for (const y of b) {
      const term = new Map(x);
      for (const [key, power] of y) term.set(key, (term.get(key) ?? 0) + power);
      terms.push(term);
    }
  return simplify(terms);
}
function logarithm(value: Growth): Growth {
  if (!value) return null;
  let result = constant();
  for (const term of value)
    for (const key of term.keys()) {
      if (key.startsWith("log(")) return null;
      result = sum(result, factor(`log(${key})`));
    }
  return result;
}
function squareRoot(value: Growth): Growth {
  if (!value) return null;
  return simplify(value.map((term) => new Map([...term].map(([key, power]) => [key, power / 2]))));
}
function format(value: Growth): string | null {
  if (!value) return null;
  const terms = value.map(
    (term) =>
      [...term]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, power]) =>
          power === 1 ? key : power === 0.5 ? `sqrt(${key})` : `${key}^${power}`,
        )
        .join(" · ") || "1",
  );
  return `O(${terms.join(" + ")})`;
}

type Token = string;
function lex(source: string): Token[] {
  // Keep literals as single tokens so their contents cannot be mistaken for code.
  const pattern =
    /\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[A-Za-z_]\w*|\d+(?:\.\d+)?|<<=|>>=|\+\+|--|\*=|\/=|\+=|-=|<=|>=|==|!=|&&|\|\||<<|>>|::|->|[^\s]/g;
  return (source.replace(/^\s*#\s*include[^\n]*/gm, "").match(pattern) ?? []).filter(
    (token) => !token.startsWith("//") && !token.startsWith("/*"),
  );
}
const identifier = (token: string | undefined): token is string =>
  !!token && /^[A-Za-z_]\w*$/.test(token);
const number = (token: string | undefined) => !!token && /^\d+(?:\.\d+)?$/.test(token);
function closeAt(tokens: Token[], start: number): number {
  const pairs: Record<string, string> = { "(": ")", "{": "}", "[": "]" };
  const stack: string[] = [];
  for (let i = start; i < tokens.length; i++) {
    const token = tokens[i]!;
    if (pairs[token]) stack.push(pairs[token]!);
    else if (token === ")" || token === "}" || token === "]") {
      if (stack.pop() !== token) throw new Error("Unbalanced source");
      if (!stack.length) return i;
    }
  }
  throw new Error("Unbalanced source");
}
function split(tokens: Token[], delimiter: string): Token[][] {
  const parts: Token[][] = [];
  let start = 0;
  for (let i = 0; i < tokens.length; i++) {
    if (["(", "{", "["].includes(tokens[i]!)) i = closeAt(tokens, i);
    else if (tokens[i] === delimiter) {
      parts.push(tokens.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(tokens.slice(start));
  return parts;
}
function expression(tokens: Token[], env: Env): Growth {
  while (tokens[0] === "(" && closeAt(tokens, 0) === tokens.length - 1)
    tokens = tokens.slice(1, -1);
  if (tokens.length === 1) {
    const t = tokens[0]!;
    return number(t) ? constant() : identifier(t) ? (env.has(t) ? env.get(t)! : factor(t)) : null;
  }
  if (
    tokens.length === 5 &&
    identifier(tokens[0]) &&
    tokens[1] === "." &&
    ["size", "length"].includes(tokens[2]!) &&
    tokens[3] === "(" &&
    tokens[4] === ")"
  ) {
    return env.get(`size:${tokens[0]}`) ?? null;
  }
  if (identifier(tokens[0]) && tokens[1] === "[") {
    const end = closeAt(tokens, 1);
    if (tokens.slice(end + 1).join("") === ".size()") {
      return env.get(`elementSize:${tokens[0]}`) ?? null;
    }
  }
  if (
    tokens.length > 2 &&
    tokens.at(-2) === "/" &&
    number(tokens.at(-1)) &&
    Number(tokens.at(-1)) > 0
  ) {
    return expression(tokens.slice(0, -2), env);
  }
  // Addition and multiplication of nonnegative size bounds.
  for (const op of ["+", "-", "*"]) {
    const parts = split(tokens, op);
    if (parts.length > 1 && parts.every((p) => p.length)) {
      return parts
        .map((p) => expression(p, env))
        .reduce((a, b) => (op === "*" ? product(a, b) : sum(a, b)), constant());
    }
  }
  return null;
}
function assignScalars(stmt: Token[], env: Env): void {
  const declaration = ["int", "long", "auto", "double", "float", "char", "bool"].includes(stmt[0]!);
  for (const assignment of declaration ? split(stmt, ",") : [stmt]) {
    const eq = assignment.indexOf("=");
    if (eq > 0 && identifier(assignment[eq - 1]) && !assignment.includes("[")) {
      const value = expression(assignment.slice(eq + 1), env);
      if (value || declaration) env.set(assignment[eq - 1]!, value);
    }
  }
}
interface Update {
  kind: "linear" | "log";
  direction: "up" | "down";
}
function loopUpdate(tokens: Token[], variable: string): Update | null {
  let t = tokens;
  if (t[0] === variable && (t[1] === "++" || t[1] === "--") && t.length === 2)
    return { kind: "linear", direction: t[1] === "++" ? "up" : "down" };
  if ((t[0] === "++" || t[0] === "--") && t[1] === variable && t.length === 2)
    return { kind: "linear", direction: t[0] === "++" ? "up" : "down" };
  if (t[0] !== variable) return null;
  if (t[1] === "=" && t[2] === variable) t = [variable, `${t[3]}=`, ...t.slice(4)];
  if (t.length !== 3 || !number(t[2]) || Number(t[2]) <= 0) return null;
  if (t[1] === "+=" || t[1] === "-=")
    return { kind: "linear", direction: t[1] === "+=" ? "up" : "down" };
  if (Number(t[2]) >= 2 && ["*=", "/=", "<<=", ">>="].includes(t[1]!))
    return { kind: "log", direction: ["*=", "<<="].includes(t[1]!) ? "up" : "down" };
  return null;
}
interface Fn {
  params: string[];
  parameterTypes: Token[][];
  body: Token[];
}
function splitParameters(tokens: Token[]): Token[][] {
  const parts: Token[][] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (["<", "(", "["].includes(t!)) depth++;
    else if ([">", ")", "]"].includes(t!)) depth--;
    else if (t === ">>") depth -= 2;
    else if (t === "," && depth === 0) {
      parts.push(tokens.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(tokens.slice(start));
  return parts.filter((part) => part.length && part[0] !== "void");
}
function functions(tokens: Token[]): { defs: Map<string, Fn>; globals: Token[] } {
  const result = new Map<string, Fn>();
  const globals: Token[] = [];
  let start = 0;
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i] === "(" && identifier(tokens[i - 1])) {
      const end = closeAt(tokens, i);
      if (tokens[end + 1] === "{") {
        const bodyEnd = closeAt(tokens, end + 1);
        const parameterTypes = splitParameters(tokens.slice(i + 1, end));
        const params = parameterTypes
          .map((p) => [...p].reverse().find(identifier))
          .filter((p): p is string => !!p && p !== "void");
        result.set(tokens[i - 1]!, {
          params,
          parameterTypes,
          body: tokens.slice(end + 2, bodyEnd),
        });
        i = bodyEnd;
        start = bodyEnd + 1;
      } else i = end;
    } else if (tokens[i] === "{") {
      throw new Error("Unsupported top-level declaration");
    } else if (tokens[i] === ";") {
      globals.push(...tokens.slice(start, i + 1));
      start = i + 1;
    }
  }
  return { defs: result, globals };
}
interface Cost {
  time: Growth;
  space: Growth;
  grows?: boolean;
  writes?: Map<string, Growth>;
}
const unit = (): Cost => ({ time: constant(), space: constant() });
function combine(a: Cost, b: Cost): Cost {
  const writes = new Map(a.writes);
  for (const [name, amount] of b.writes ?? []) {
    writes.set(name, writes.has(name) ? sum(writes.get(name)!, amount) : amount);
  }
  return {
    time: sum(a.time, b.time),
    space: sum(a.space, b.space),
    grows: !!a.grows || !!b.grows,
    writes,
  };
}
function applyWrites(env: Env, cost: Cost): void {
  for (const [name, amount] of cost.writes ?? []) {
    const key = `size:${name}`;
    if (env.has(key)) env.set(key, sum(env.get(key)!, amount));
  }
}
function addWrite(cost: Cost, name: string): void {
  cost.grows = true;
  cost.writes ??= new Map();
  cost.writes.set(name, sum(cost.writes.get(name) ?? constant(), constant()));
}
function loopEnvironment(env: Env, body: Token[], iterations: Growth, defs: Map<string, Fn>): Env {
  const nested = new Map(env);
  const count = product(env.get("@iterations") ?? constant(), iterations);
  nested.set("@iterations", count);
  for (let i = 0; i < body.length; i++) {
    const name = body[i];
    if (!identifier(name) || !containerKind(env, name)) continue;
    const mutates =
      body[i + 1] === "[" ||
      (body[i + 1] === "." &&
        ["push_back", "push_front", "push", "insert", "emplace", "emplace_back"].includes(
          body[i + 2]!,
        ));
    const key = `size:${name}`;
    if (mutates && env.has(key)) nested.set(key, sum(env.get(key)!, count));
  }
  for (let i = 0; i < body.length; i++) {
    const fn = defs.get(body[i]!);
    if (!fn || body[i + 1] !== "(") continue;
    const end = closeAt(body, i + 1);
    const args = split(body.slice(i + 2, end), ",");
    args.forEach((arg, index) => {
      const name = arg.length === 1 ? arg[0] : undefined;
      const type = fn.parameterTypes[index] ?? [];
      if (!name || !type.includes("&") || type.includes("const") || !containerKind(env, name))
        return;
      const key = `size:${name}`;
      if (env.has(key)) nested.set(key, sum(env.get(key)!, count));
    });
  }
  return nested;
}
function operationCost(kind: ContainerKind, size: Growth): Growth {
  if (["map", "set", "priority_queue"].includes(kind)) return logarithm(size);
  // Hash tables can degrade to linear time per operation with collisions.
  if (["unordered_map", "unordered_set"].includes(kind)) return sum(constant(), size);
  return constant();
}
function repeat(cost: Cost, iterations: Growth): Cost {
  return {
    time: product(iterations, cost.time),
    space: cost.grows ? product(iterations, cost.space) : cost.space,
    grows: !!cost.grows,
    writes: new Map(
      [...(cost.writes ?? [])].map(([name, amount]) => [name, product(iterations, amount)]),
    ),
  };
}

export function estimateCppComplexity(source: string): ComplexityEstimate {
  const notes = new Set<string>();
  const unknown = (reason: string): Cost => {
    notes.add(reason);
    return { time: null, space: null };
  };
  try {
    if (source.length > 100_000 || /^\s*#(?!\s*include\b)/m.test(source)) {
      unknown("Preprocessor directives or source size exceed the supported subset.");
      return { time: null, space: null, notes: [...notes] };
    }
    const tokens = lex(source);
    const { defs, globals } = functions(tokens);
    if (!defs.has("main")) throw new Error("No main function");
    const active = new Set<string>();
    const globalEnv: Env = new Map();
    let remainingStatements = 50_000;
    function analyzeFunction(name: string, args: Growth[], bindings: Env = new Map()): Cost {
      const fn = defs.get(name);
      if (!fn || active.has(name)) return unknown("Indirect or mutual recursion is unsupported.");
      active.add(name);
      const env: Env = new Map(globalEnv);
      fn.params.forEach((p, i) => env.set(p, args[i] ?? factor(p)));
      for (const [key, value] of bindings) env.set(key, value);
      const selfCalls: Token[][][] = [];
      const cost = block(fn.body, env, name, selfCalls);
      active.delete(name);
      if (!selfCalls.length) return cost;
      if (
        cost.grows ||
        fn.parameterTypes.some(
          (type) => containerKinds.some((kind) => type.includes(kind)) && !type.includes("&"),
        )
      ) {
        return unknown("Recursive container mutation or copying is unsupported.");
      }
      // Divide-and-conquer over an inclusive interval, as in merge sort.
      if (selfCalls.length === 2 && fn.body.includes("if")) {
        for (let l = 0; l < fn.params.length; l++)
          for (let r = 0; r < fn.params.length; r++) {
            if (l === r) continue;
            const left = fn.params[l]!;
            const right = fn.params[r]!;
            const midpoint = fn.body.findIndex(
              (t, i) =>
                identifier(t) &&
                fn.body[i + 1] === "=" &&
                [`${left}+(${right}-${left})/2`, `(${left}+${right})/2`].some((value) => {
                  const end = fn.body.indexOf(";", i + 2);
                  return end >= 0 && fn.body.slice(i + 2, end).join("") === value;
                }),
            );
            if (midpoint < 0) continue;
            const mid = fn.body[midpoint]!;
            const matches = (call: Token[][], a: string, b: string) =>
              call[l]?.join("") === a &&
              call[r]?.join("") === b &&
              fn.params.every((p, i) => i === l || i === r || call[i]?.join("") === p);
            if (!(
              (matches(selfCalls[0]!, left, mid) && matches(selfCalls[1]!, `${mid}+1`, right)) ||
              (matches(selfCalls[1]!, left, mid) && matches(selfCalls[0]!, `${mid}+1`, right))
            ))
              continue;
            const size = sum(args[l] ?? null, args[r] ?? null);
            if (!size) return unknown("The recursive interval size could not be established.");
            const depth = logarithm(size);
            const sameGrowth = format(cost.time) === format(size);
            const sameSpace = format(cost.space) === format(size);
            const constantWork = cost.time?.length === 1 && cost.time[0]!.size === 0;
            notes.add("Balanced interval recursion and stack depth are included.");
            return {
              time: constantWork
                ? size
                : sameGrowth
                  ? product(size, depth)
                  : sum(size, product(cost.time, depth)),
              space: sameSpace ? sum(size, depth) : product(cost.space, depth),
            };
          }
      }
      // Recognize a single decreasing/halving recursive argument.
      const parameterIndex = fn.params.findIndex((p, index) =>
        selfCalls.every((call) => {
          const arg = call[index] ?? [];
          return (
            arg.length === 3 &&
            arg[0] === p &&
            ["-", "/"].includes(arg[1]!) &&
            number(arg[2]) &&
            Number(arg[2]) > (arg[1] === "/" ? 1 : 0)
          );
        }),
      );
      const parameter = fn.params[parameterIndex];
      const unchanged = selfCalls.every((call) =>
        fn.params.every(
          (p, index) =>
            index === parameterIndex || (call[index]?.length === 1 && call[index]?.[0] === p),
        ),
      );
      const firstArgs = selfCalls.map((call) => call[parameterIndex] ?? []);
      const decreases = firstArgs.every(
        (a) =>
          a[0] === parameter && a[1] === "-" && number(a[2]) && Number(a[2]) > 0 && a.length === 3,
      );
      const halves = firstArgs.every(
        (a) =>
          a[0] === parameter && a[1] === "/" && number(a[2]) && Number(a[2]) > 1 && a.length === 3,
      );
      const size = args[parameterIndex] ?? null;
      if (parameter && size && unchanged && fn.body.includes("if") && selfCalls.length === 2) {
        const first = firstArgs[0] ?? [];
        const second = firstArgs[1] ?? [];
        const calls = fn.body.flatMap((token, index) =>
          token === name && fn.body[index + 1] === "(" ? [index] : [],
        );
        const between =
          calls.length === 2 ? fn.body.slice(closeAt(fn.body, calls[0]! + 1) + 1, calls[1]!) : [];
        const joined = between.length === 1 && between[0] === "+";
        const step = (a: Token[]) =>
          a.length === 3 && a[0] === parameter && a[1] === "-" && (a[2] === "1" || a[2] === "2");
        const half = (a: Token[]) =>
          a.length === 3 && a[0] === parameter && a[1] === "/" && a[2] === "2";
        const simpleSize =
          size.length === 1 && size[0]!.size === 1 ? [...size[0]!.entries()][0] : undefined;
        const constantWork = cost.time?.length === 1 && cost.time[0]!.size === 0;
        if (
          joined &&
          step(first) &&
          step(second) &&
          (first[2] === "1" || second[2] === "1") &&
          simpleSize?.[1] === 1 &&
          constantWork
        ) {
          const base = first[2] === "2" || second[2] === "2" ? "φ" : "2";
          notes.add(
            "Branching recursion and stack depth are included. φ denotes the golden ratio.",
          );
          return { time: factor(`${base}^${simpleSize[0]}`), space: product(size, cost.space) };
        }
        if (joined && half(first) && half(second)) {
          const depth = logarithm(size);
          notes.add("Balanced branching recursion and stack depth are included.");
          return {
            time: constantWork ? size : product(size, product(depth, cost.time)),
            space: product(depth, cost.space),
          };
        }
      }
      if (
        !parameter ||
        !size ||
        !unchanged ||
        !fn.body.includes("if") ||
        (!decreases && !halves) ||
        selfCalls.length !== 1
      ) {
        return unknown("This recursive recurrence could not be bounded.");
      }
      const depth = halves ? logarithm(size) : size;
      notes.add("Recursive stack depth is included.");
      return { time: product(depth, cost.time), space: product(depth, cost.space) };
    }
    function statementEnd(body: Token[], start: number): number {
      if (body[start] === "{") return closeAt(body, start) + 1;
      if (["for", "while", "if"].includes(body[start] ?? "") && body[start + 1] === "(") {
        const end = statementEnd(body, closeAt(body, start + 1) + 1);
        return body[end] === "else" ? statementEnd(body, end + 1) : end;
      }
      let i = start;
      for (; i < body.length; i++) {
        if (["(", "[", "{"].includes(body[i]!)) i = closeAt(body, i);
        else if (body[i] === ";") return i + 1;
      }
      return i;
    }
    function drainSize(header: Token[], body: Token[], env: Env): Growth {
      // A container-draining loop executes at most once per stored element.
      if (
        identifier(header[0]) &&
        header[1] === "." &&
        header[2] === "size" &&
        header.slice(3).join("") === "()>0" &&
        containerKind(env, header[0])
      ) {
        return drainSize(["!", header[0], ".", "empty", "(", ")"], body, env);
      }
      const h = header[0] === "!" ? header.slice(1) : header;
      const receiver = h[0];
      if (
        !identifier(receiver) ||
        h[1] !== "." ||
        !["empty", "size"].includes(h[2]!) ||
        h[3] !== "(" ||
        h[4] !== ")" ||
        h.length !== 5
      )
        return null;
      if ((header[0] === "!") !== (h[2] === "empty")) return null;
      const kind = containerKind(env, receiver);
      if (!kind) return null;
      const statements =
        body[0] === "{" && closeAt(body, 0) === body.length - 1 ? body.slice(1, -1) : body;
      if (statements.some((t) => ["if", "for", "while", "continue", "goto"].includes(t)))
        return null;
      let removals = 0;
      for (let i = 0; i < statements.length; i++) {
        if (statements[i] !== receiver) continue;
        if (
          statements[i + 1] === "." &&
          ["pop", "pop_back", "pop_front", "erase"].includes(statements[i + 2]!)
        )
          removals++;
        else return null;
      }
      return removals === 1 ? (env.get(`size:${receiver}`) ?? null) : null;
    }
    // Recognize the usual two-bound binary search, including inclusive bounds.
    // Require both branches to move a boundary toward the midpoint.
    function binarySearchSize(header: Token[], body: Token[], env: Env): Growth {
      const [left, comparison, right] = header;
      if (
        header.length !== 3 ||
        !identifier(left) ||
        !identifier(right) ||
        left === right ||
        !["<", "<="].includes(comparison!)
      )
        return null;
      const statements =
        body[0] === "{" && closeAt(body, 0) === body.length - 1 ? body.slice(1, -1) : body;
      const firstEnd = statementEnd(statements, 0);
      const declaration = statements.slice(0, firstEnd - 1);
      const eq = declaration.indexOf("=");
      const mid = declaration[eq - 1];
      if (eq < 1 || !identifier(mid) || mid === left || mid === right) return null;
      const midpoint = declaration.slice(eq + 1).join("");
      if (
        ![
          `${left}+(${right}-${left})/2`,
          `(${left}+${right})/2`,
          `(${right}+${left})/2`,
          `(${left}+${right})>>1`,
          `(${right}+${left})>>1`,
        ].includes(midpoint)
      )
        return null;
      const lower = `${left}=${mid}+1`;
      const upper = `${right}=${mid}${comparison === "<=" ? "-1" : ""}`;
      type Path = "none" | "lower" | "upper" | "exit";
      function paths(part: Token[]): Set<Path> | null {
        if (part[0] === "{" && closeAt(part, 0) === part.length - 1) part = part.slice(1, -1);
        let result = new Set<Path>(["none"]);
        for (let i = 0; i < part.length;) {
          let next: Set<Path> | null;
          let end: number;
          if (part[i] === "if" && part[i + 1] === "(") {
            const conditionEnd = closeAt(part, i + 1);
            const condition = part.slice(i + 2, conditionEnd);
            if (
              condition.some((token) => ["=", "++", "--", "+=", "-=", "*=", "/="].includes(token))
            )
              return null;
            const thenEnd = statementEnd(part, conditionEnd + 1);
            const yes = paths(part.slice(conditionEnd + 1, thenEnd));
            const hasElse = part[thenEnd] === "else";
            end = hasElse ? statementEnd(part, thenEnd + 1) : thenEnd;
            const no = hasElse ? paths(part.slice(thenEnd + 1, end)) : new Set<Path>(["none"]);
            if (!yes || !no) return null;
            next = new Set([...yes, ...no]);
          } else {
            end = statementEnd(part, i);
            if (end <= i) return null;
            const statement = part.slice(i, end - 1).join("");
            next =
              statement === lower
                ? new Set(["lower"])
                : statement === upper
                  ? new Set(["upper"])
                  : part[i] === "return" || statement === "break"
                    ? new Set(["exit"])
                    : null;
          }
          if (!next) return null;
          const combined = new Set<Path>();
          for (const previous of result)
            for (const current of next) {
              if (previous === "exit") combined.add("exit");
              else if (previous === "none") combined.add(current);
              else if (current === "none") combined.add(previous);
              else return null;
            }
          result = combined;
          i = end;
        }
        return result;
      }
      const outcomes = paths(statements.slice(firstEnd));
      if (!outcomes || outcomes.has("none") || !outcomes.has("lower") || !outcomes.has("upper"))
        return null;
      return sum(
        env.has(left) ? env.get(left)! : factor(left),
        env.has(right) ? env.get(right)! : factor(right),
      );
    }
    function block(body: Token[], env: Env, current: string, selfCalls: Token[][][]): Cost {
      let result = unit();
      for (let i = 0; i < body.length;) {
        if (--remainingStatements < 0) throw new Error("Analysis budget exceeded");
        const t = body[i]!;
        if (t === ";") {
          i++;
          continue;
        }
        if (t === "{") {
          const end = closeAt(body, i);
          result = combine(result, block(body.slice(i + 1, end), new Map(env), current, selfCalls));
          i = end + 1;
          continue;
        }
        if (["for", "while", "if"].includes(t) && body[i + 1] === "(") {
          const end = closeAt(body, i + 1);
          const header = body.slice(i + 2, end);
          const endBody = statementEnd(body, end + 1);
          const nested = new Map(env);
          let iterations: Growth = constant();
          if (t !== "if") {
            const range = t === "for" ? split(header, ":") : [];
            if (range.length === 2 && range[1]?.length === 1) {
              iterations = env.get(`size:${range[1][0]}`) ?? null;
              if (!iterations) notes.add("The range size could not be established.");
              const declaration = range[0] ?? [];
              const element = [...declaration].reverse().find(identifier);
              const container = range[1][0]!;
              const elementSize = env.get(`elementSize:${container}`);
              if (element && elementSize) {
                nested.set(`size:${element}`, elementSize);
                nested.set("kind:vector:" + element, constant());
                nested.set(`rowOf:${element}:${container}`, constant());
              }
            } else {
              const forParts = t === "for" ? split(header, ";") : [];
              const binaryHeader =
                t === "while"
                  ? header
                  : forParts.length === 3 && forParts[2]?.length === 0
                    ? forParts[1]!
                    : [];
              if (t === "for" && binaryHeader.length) assignScalars(forParts[0]!, nested);
              const draining =
                t === "while" ? drainSize(header, body.slice(end + 1, endBody), nested) : null;
              const interval = binaryHeader.length
                ? binarySearchSize(binaryHeader, body.slice(end + 1, endBody), nested)
                : null;
              if (draining || interval) {
                const callsBefore = selfCalls.length;
                const loopBody = body.slice(end + 1, endBody);
                const depth = draining ?? logarithm(interval);
                const inner = block(
                  loopBody,
                  loopEnvironment(nested, loopBody, depth, defs),
                  current,
                  selfCalls,
                );
                if (selfCalls.length !== callsBefore)
                  return unknown("Recursion inside a loop is unsupported.");
                const repeated = repeat(inner, depth);
                applyWrites(env, repeated);
                result = combine(result, repeated);
                i = endBody;
                continue;
              }
              const parts =
                t === "for" ? split(header, ";") : [[], header, body.slice(end + 1, endBody)];
              if (parts.length !== 3) return unknown("Range loops or unsupported loop syntax.");
              const [init, condition, update] = parts as [Token[], Token[], Token[]];
              const equals = init.indexOf("=");
              const variable = equals > 0 ? init[equals - 1] : condition[0];
              const comparison = condition.findIndex((x) =>
                ["<", "<=", ">", ">=", "!="].includes(x),
              );
              const squared =
                condition[0] === variable &&
                condition[1] === "*" &&
                condition[2] === variable &&
                comparison === 3;
              if (
                !identifier(variable) ||
                (comparison !== 1 && !squared) ||
                condition[0] !== variable
              ) {
                return unknown("A loop bound could not be established.");
              }
              const comparisonOp = condition[comparison];
              const decreasing = [">", ">="].includes(comparisonOp!);
              const rawBound = expression(condition.slice(comparison + 1), env);
              const bound = squared ? squareRoot(rawBound) : rawBound;
              let change = t === "for" ? loopUpdate(update, variable) : null;
              if (t === "while") {
                let statements = body.slice(end + 1, endBody);
                if (statements[0] === "{") statements = statements.slice(1, -1);
                const candidates = split(statements, ";")
                  .map((part) => loopUpdate(part, variable))
                  .filter((part): part is Update => !!part);
                if (candidates.length === 1) change = candidates[0]!;
              }
              if (
                !change ||
                (squared && (change.kind !== "linear" || change.direction !== "up")) ||
                comparisonOp === "!=" ||
                change.direction !== (decreasing ? "down" : "up")
              ) {
                return unknown("A loop update or termination bound could not be established.");
              }
              if (change.kind === "log" && !decreasing && equals > 0 && init[equals + 1] === "0") {
                return unknown("A multiplicative loop starts at zero.");
              }
              const initial =
                equals > 0
                  ? expression(init.slice(equals + 1), env)
                  : (env.get(variable) ?? factor(variable));
              const size = decreasing ? initial : bound;
              if (!size) notes.add("A loop bound could not be established.");
              iterations = change.kind === "log" ? logarithm(size) : size;
              nested.set(variable, size);
            }
          }
          const callsBefore = selfCalls.length;
          const loopBody = body.slice(end + 1, endBody);
          const bodyEnv = t === "if" ? nested : loopEnvironment(nested, loopBody, iterations, defs);
          let inner = block(loopBody, bodyEnv, current, selfCalls);
          if (t !== "if" && selfCalls.length !== callsBefore) {
            return unknown("Recursion inside a loop is unsupported.");
          }
          if (
            t === "if" &&
            header.some((token, index) => identifier(token) && header[index + 1] === "(")
          ) {
            inner = combine(inner, block([...header, ";"], new Map(env), current, selfCalls));
          }
          if (t !== "if") inner = repeat(inner, iterations);
          // Preserve row sizes after resizing a multidimensional vector in a loop.
          for (let j = 0; j < loopBody.length; j++) {
            const parent = loopBody[j];
            if (!identifier(parent) || !env.has(`elementSize:${parent}`)) continue;
            let dot = j + 1;
            if (loopBody[dot] === "[") dot = closeAt(loopBody, dot) + 1;
            if (
              loopBody[dot] !== "." ||
              loopBody[dot + 1] !== "resize" ||
              loopBody[dot + 2] !== "("
            )
              continue;
            const endArgs = closeAt(loopBody, dot + 2);
            const requested = expression(loopBody.slice(dot + 3, endArgs), bodyEnv);
            env.set(`elementSize:${parent}`, sum(env.get(`elementSize:${parent}`)!, requested));
          }
          const range = t === "for" ? split(header, ":") : [];
          if (range.length === 2) {
            const element = [...(range[0] ?? [])].reverse().find(identifier);
            const parent = range[1]?.[0];
            if (element && parent && env.has(`elementSize:${parent}`)) {
              const resize = loopBody.findIndex(
                (token, j) =>
                  token === element &&
                  loopBody[j + 1] === "." &&
                  loopBody[j + 2] === "resize" &&
                  loopBody[j + 3] === "(",
              );
              if (resize >= 0) {
                const endArgs = closeAt(loopBody, resize + 3);
                env.set(
                  `elementSize:${parent}`,
                  expression(loopBody.slice(resize + 4, endArgs), bodyEnv),
                );
              }
            }
          }
          applyWrites(env, inner);
          result = combine(result, inner);
          i = endBody;
          if (t === "if" && body[i] === "else") {
            const next = statementEnd(body, i + 1);
            result = combine(
              result,
              block(body.slice(i + 1, next), new Map(env), current, selfCalls),
            );
            i = next;
          }
          continue;
        }
        if (["do", "switch", "goto", "throw"].includes(t)) {
          return unknown("A control-flow construct is unsupported.");
        }
        const end = statementEnd(body, i);
        if (end <= i) return unknown("A statement could not be parsed.");
        const stmt = body.slice(i, end - 1);
        let local = unit();
        if (stmt.some((token) => ["new", "delete"].includes(token))) {
          local = combine(local, unknown("Dynamic allocation is unsupported."));
        }
        const declaration = containerDeclaration(stmt, env);
        if (declaration) {
          local.time = sum(local.time, declaration.time);
          local.space = sum(local.space, declaration.storage);
          env.set(`size:${declaration.name}`, declaration.size);
          env.set(`storage:${declaration.name}`, declaration.storage);
          env.set(`kind:${declaration.kind}:${declaration.name}`, constant());
          if (declaration.elementSize !== undefined)
            env.set(`elementSize:${declaration.name}`, declaration.elementSize);
          if (declaration.elementStorage !== undefined)
            env.set(`elementStorage:${declaration.name}`, declaration.elementStorage);
          if (["unordered_map", "unordered_set"].includes(declaration.kind))
            notes.add(
              "Hash-table operations use worst-case collision bounds; expected lookup and insertion are O(1).",
            );
        }
        for (let j = 1; j < stmt.length; j++) {
          if (
            stmt[j] !== "[" ||
            !identifier(stmt[j - 1]) ||
            !["int", "long", "char", "double", "bool", "float"].includes(stmt[j - 2]!)
          )
            continue;
          let size: Growth = constant();
          const arrayName = stmt[j - 1]!;
          while (stmt[j] === "[") {
            const end = closeAt(stmt, j);
            size = product(size, expression(stmt.slice(j + 1, end), env));
            j = end + 1;
          }
          local.space = sum(local.space, size);
          env.set(`size:${arrayName}`, size);
        }
        for (let j = 0; j < stmt.length - 1; j++) {
          const name = stmt[j];
          if (!identifier(name) || stmt[j + 1] !== "[") continue;
          const kind = containerKind(env, name);
          if (kind === "map" || kind === "unordered_map") {
            local.time = sum(local.time, operationCost(kind, env.get(`size:${name}`) ?? null));
            addWrite(local, name);
          }
        }
        for (let j = 0; j < stmt.length; j++) {
          if (!identifier(stmt[j]) || stmt[j + 1] !== "(") continue;
          const name = stmt[j]!;
          const endCall = closeAt(stmt, j + 1);
          const args = split(stmt.slice(j + 2, endCall), ",");
          const member = [".", "->"].includes(stmt[j - 1] ?? "");
          if (member) {
            let receiver = stmt[j - 2]!;
            let rowParent: string | undefined;
            if (receiver === "]") {
              let depth = 1;
              let k = j - 3;
              for (; k >= 0 && depth; k--) {
                if (stmt[k] === "]") depth++;
                else if (stmt[k] === "[") depth--;
              }
              const parent = stmt[k];
              if (identifier(parent) && env.has(`elementSize:${parent}`)) {
                rowParent = parent;
                receiver = parent;
              }
            }
            const kind = rowParent ? "vector" : containerKind(env, receiver);
            const size = env.get(`${rowParent ? "elementSize" : "size"}:${receiver}`) ?? null;
            rowParent ??= [...env.keys()]
              .find((key) => key.startsWith(`rowOf:${receiver}:`))
              ?.split(":")[2];
            if (
              ["push_back", "push_front", "push", "insert", "emplace", "emplace_back"].includes(
                name,
              )
            ) {
              addWrite(local, rowParent ?? receiver);
              if (kind)
                local.time = sum(
                  local.time,
                  name === "insert" && ["vector", "deque"].includes(kind)
                    ? size
                    : operationCost(kind, size),
                );
              else local = combine(local, unknown(`Method ${name} is unsupported.`));
            } else if (
              [
                "find",
                "count",
                "lower_bound",
                "upper_bound",
                "erase",
                "pop",
                "pop_back",
                "pop_front",
              ].includes(name)
            ) {
              if (!kind) local = combine(local, unknown(`Method ${name} is unsupported.`));
              else
                local.time = sum(
                  local.time,
                  name === "erase" && ["vector", "deque"].includes(kind)
                    ? size
                    : operationCost(kind, size),
                );
            } else if (["resize", "reserve", "assign"].includes(name) && kind === "vector") {
              const requested = expression(args[0] ?? [], env);
              local.time = sum(local.time, sum(size, requested));
              local.space = sum(local.space, requested);
              if (name !== "reserve")
                env.set(
                  `${rowParent ? "elementSize" : "size"}:${rowParent ?? receiver}`,
                  requested,
                );
              if (rowParent) addWrite(local, rowParent);
            } else if (name === "sort" && kind === "list") {
              local.time = sum(local.time, product(size, logarithm(size)));
              local.space = sum(local.space, logarithm(size));
            } else if (
              ![
                "size",
                "empty",
                "back",
                "front",
                "begin",
                "end",
                "length",
                "top",
                "cbegin",
                "cend",
              ].includes(name)
            ) {
              local = combine(local, unknown(`Method ${name} is unsupported.`));
            }
          } else if (declaration && name === declaration.name && stmt[j - 1] !== ".") {
            // Container constructor syntax.
          } else if (defs.has(name)) {
            if (name === current) selfCalls.push(args);
            else {
              const fn = defs.get(name)!;
              const bindings: Env = new Map();
              const aliases = new Map<string, string>();
              let copies = unit();
              args.forEach((arg, index) => {
                const actual = arg.length === 1 ? arg[0] : undefined;
                const param = fn.params[index];
                const kind = actual ? containerKind(env, actual) : undefined;
                if (!actual || !param || !kind) return;
                for (const prefix of ["size", "storage", "elementSize", "elementStorage"]) {
                  if (env.has(`${prefix}:${actual}`))
                    bindings.set(`${prefix}:${param}`, env.get(`${prefix}:${actual}`)!);
                }
                bindings.set(`kind:${kind}:${param}`, constant());
                if (fn.parameterTypes[index]?.includes("&")) aliases.set(param, actual);
                else {
                  const size = sum(
                    env.get(`size:${actual}`) ?? null,
                    env.get(`storage:${actual}`) ?? constant(),
                  );
                  copies = combine(copies, { time: size, space: size });
                }
              });
              const cost = analyzeFunction(
                name,
                args.map((a) => expression(a, env)),
                bindings,
              );
              const writes = new Map<string, Growth>();
              for (const [param, amount] of cost.writes ?? []) {
                const actual = aliases.get(param);
                if (actual) writes.set(actual, amount);
              }
              local = combine(local, combine(copies, { ...cost, writes, grows: writes.size > 0 }));
            }
          } else if (
            [
              "sort",
              "stable_sort",
              "binary_search",
              "lower_bound",
              "upper_bound",
              "find",
              "find_if",
              "count",
              "count_if",
              "accumulate",
              "reverse",
              "fill",
              "iota",
              "min_element",
              "max_element",
              "unique",
              "all_of",
              "any_of",
              "none_of",
            ].includes(name)
          ) {
            const range = args[0] ?? [];
            const container = range[0];
            const size = container ? (env.get(`size:${container}`) ?? null) : null;
            const kind = container ? containerKind(env, container) : undefined;
            const sorted = name === "sort" || name === "stable_sort";
            const binary = ["binary_search", "lower_bound", "upper_bound"].includes(name);
            const randomAccess = kind === "vector" || kind === "deque";
            const elementKey = `elementStorage:${container}`;
            const elementWork = env.has(elementKey) ? env.get(elementKey)! : constant();
            const customComparator = sorted && args.length > 2;
            if (customComparator) {
              local = combine(local, unknown("Custom sorting comparators are unsupported."));
              continue;
            }
            local = combine(local, {
              time: product(
                elementWork,
                sorted
                  ? product(size, logarithm(size))
                  : binary && randomAccess
                    ? logarithm(size)
                    : size,
              ),
              space: name === "sort" ? logarithm(size) : name === "stable_sort" ? size : constant(),
            });
            if (!size) notes.add("The algorithm's range size could not be determined.");
          } else if (
            ![
              "int",
              "long",
              "double",
              "float",
              "char",
              "bool",
              "string",
              "vector",
              "sizeof",
              "min",
              "max",
              "abs",
              "getline",
            ].includes(name)
          ) {
            local = combine(local, unknown(`Call to ${name} is unsupported.`));
          }
          // Continue scanning to account for calls nested in arguments.
        }
        for (let j = 0; j < stmt.length - 1; j++) {
          if (stmt.includes("cin") && stmt[j] === ">>" && identifier(stmt[j + 1])) {
            const inputName = stmt[j + 1]!;
            env.set(inputName, factor(inputName));
          }
        }
        if (stmt[0] === "string" && identifier(stmt[1])) {
          env.set(`string:${stmt[1]}`, constant());
          env.set(`size:${stmt[1]}`, constant());
        }
        for (let j = 0; j < stmt.length - 1; j++) {
          if (
            stmt.includes("cin") &&
            stmt[j] === ">>" &&
            identifier(stmt[j + 1]) &&
            env.has(`string:${stmt[j + 1]}`)
          ) {
            local.space = sum(local.space, factor(stmt[j + 1]!));
            env.set(`size:${stmt[j + 1]}`, factor(stmt[j + 1]!));
          }
        }
        assignScalars(stmt, env);
        applyWrites(env, local);
        result = combine(result, local);
        i = end;
      }
      return result;
    }
    const globalCost = block(globals, globalEnv, "<global>", []);
    const cost = combine(globalCost, analyzeFunction("main", []));
    if (cost.time && cost.space)
      notes.add("Bounds use input variable names and standard amortized container operations.");
    return { time: format(cost.time), space: format(cost.space), notes: [...notes] };
  } catch {
    return { time: null, space: null, notes: ["The source could not be analyzed reliably."] };
  }
}
