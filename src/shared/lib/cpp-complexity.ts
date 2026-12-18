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
function format(value: Growth): string | null {
  if (!value) return null;
  const terms = value.map(
    (term) =>
      [...term]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, power]) => (power === 1 ? key : `${key}^${power}`))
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
    return number(t) ? constant() : identifier(t) ? (env.get(t) ?? factor(t)) : null;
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
  body: Token[];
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
        const params = split(tokens.slice(i + 1, end), ",")
          .map((p) => [...p].reverse().find(identifier))
          .filter((p): p is string => !!p && p !== "void");
        result.set(tokens[i - 1]!, { params, body: tokens.slice(end + 2, bodyEnd) });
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
}
const unit = (): Cost => ({ time: constant(), space: constant() });
const combine = (a: Cost, b: Cost): Cost => ({
  time: sum(a.time, b.time),
  space: sum(a.space, b.space),
  grows: !!a.grows || !!b.grows,
});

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
    function analyzeFunction(name: string, args: Growth[]): Cost {
      const fn = defs.get(name);
      if (!fn || active.has(name)) return unknown("Indirect or mutual recursion is unsupported.");
      active.add(name);
      const env: Env = new Map(globalEnv);
      fn.params.forEach((p, i) => env.set(p, args[i] ?? factor(p)));
      const selfCalls: Token[][][] = [];
      const cost = block(fn.body, env, name, selfCalls);
      active.delete(name);
      if (!selfCalls.length) return cost;
      // Recognize a single decreasing/halving recursive argument.
      const parameter = fn.params[0];
      const firstArgs = selfCalls.map((call) => call[0] ?? []);
      const decreases = firstArgs.every(
        (a) =>
          a[0] === parameter && a[1] === "-" && number(a[2]) && Number(a[2]) > 0 && a.length === 3,
      );
      const halves = firstArgs.every(
        (a) =>
          a[0] === parameter && a[1] === "/" && number(a[2]) && Number(a[2]) > 1 && a.length === 3,
      );
      const size = args[0] ?? null;
      if (
        !parameter ||
        !size ||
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
            const parts =
              t === "for" ? split(header, ";") : [[], header, body.slice(end + 1, endBody)];
            if (parts.length !== 3) return unknown("Range loops or unsupported loop syntax.");
            const [init, condition, update] = parts as [Token[], Token[], Token[]];
            const equals = init.indexOf("=");
            const variable = equals > 0 ? init[equals - 1] : condition[0];
            const comparison = condition.findIndex((x) => ["<", "<=", ">", ">=", "!="].includes(x));
            if (!identifier(variable) || comparison !== 1 || condition[0] !== variable) {
              return unknown("A loop bound could not be established.");
            }
            const comparisonOp = condition[comparison];
            const decreasing = [">", ">="].includes(comparisonOp!);
            const bound = expression(condition.slice(comparison + 1), env);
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
          const callsBefore = selfCalls.length;
          let inner = block(body.slice(end + 1, endBody), nested, current, selfCalls);
          if (t !== "if" && selfCalls.length !== callsBefore) {
            return unknown("Recursion inside a loop is unsupported.");
          }
          if (
            t === "if" &&
            header.some((token, index) => identifier(token) && header[index + 1] === "(")
          ) {
            inner = combine(inner, block([...header, ";"], new Map(env), current, selfCalls));
          }
          if (t !== "if")
            inner = {
              time: product(iterations, inner.time),
              space: inner.grows ? product(iterations, inner.space) : inner.space,
              grows: !!inner.grows,
            };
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
        if (
          stmt.some((token) =>
            [
              "new",
              "delete",
              "map",
              "set",
              "unordered_map",
              "unordered_set",
              "priority_queue",
              "deque",
              "list",
            ].includes(token),
          )
        ) {
          local = combine(
            local,
            unknown("Dynamic allocation or container operations are unsupported."),
          );
        }
        // Dynamic containers and arrays count toward auxiliary storage.
        const vector = stmt.indexOf("vector");
        if (vector >= 0 && stmt.slice(vector + 1).includes("vector")) {
          local = combine(local, unknown("Nested vector allocation is unsupported."));
        }
        if (vector >= 0) {
          const open = stmt.findIndex((x, j) => j > vector && x === "(");
          if (open >= 0) {
            const size = expression(
              split(stmt.slice(open + 1, closeAt(stmt, open)), ",")[0] ?? [],
              env,
            );
            local.space = sum(local.space, size);
            local.time = sum(local.time, size);
          } else if (!stmt.includes("=")) {
            // An empty vector has constant storage until it grows.
          }
        }
        for (let j = 1; j < stmt.length; j++) {
          if (
            stmt[j] !== "[" ||
            !identifier(stmt[j - 1]) ||
            !["int", "long", "char", "double", "bool", "float"].includes(stmt[j - 2]!)
          )
            continue;
          let size: Growth = constant();
          while (stmt[j] === "[") {
            const end = closeAt(stmt, j);
            size = product(size, expression(stmt.slice(j + 1, end), env));
            j = end + 1;
          }
          local.space = sum(local.space, size);
        }
        for (let j = 0; j < stmt.length; j++) {
          if (!identifier(stmt[j]) || stmt[j + 1] !== "(") continue;
          const name = stmt[j]!;
          const endCall = closeAt(stmt, j + 1);
          const args = split(stmt.slice(j + 2, endCall), ",");
          const member = [".", "->"].includes(stmt[j - 1] ?? "");
          if (member) {
            if (["push_back", "push"].includes(name)) local.grows = true;
            if (
              ![
                "size",
                "empty",
                "push_back",
                "pop_back",
                "back",
                "front",
                "begin",
                "end",
                "length",
                "top",
                "push",
                "pop",
              ].includes(name)
            ) {
              local = combine(local, unknown(`Method ${name} is unsupported.`));
            }
          } else if (vector >= 0 && j > vector && stmt[j - 1] === ">") {
            // Constructor syntax, for example vector<int> a(n).
          } else if (defs.has(name)) {
            if (name === current) selfCalls.push(args);
            else
              local = combine(
                local,
                analyzeFunction(
                  name,
                  args.map((a) => expression(a, env)),
                ),
              );
          } else if (name === "sort" || name === "stable_sort") {
            const range = args[0] ?? [];
            const container = range[0];
            const size = container ? (env.get(`size:${container}`) ?? null) : null;
            local = combine(local, {
              time: product(size, logarithm(size)),
              space: name === "sort" ? logarithm(size) : size,
            });
            if (!size) notes.add("The sorted range size could not be determined.");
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
        if (vector >= 0) {
          const close = stmt.indexOf(">", vector);
          const varName = close >= 0 ? stmt[close + 1] : undefined;
          const open = stmt.indexOf("(");
          if (identifier(varName) && open >= 0) {
            env.set(
              `size:${varName}`,
              expression(split(stmt.slice(open + 1, closeAt(stmt, open)), ",")[0] ?? [], env),
            );
          }
        }
        for (let j = 0; j < stmt.length - 1; j++) {
          if (stmt[j] === ">>" && identifier(stmt[j + 1])) {
            const inputName = stmt[j + 1]!;
            env.set(inputName, factor(inputName));
          }
        }
        if (stmt[0] === "string" && identifier(stmt[1])) {
          env.set(`string:${stmt[1]}`, constant());
        }
        for (let j = 0; j < stmt.length - 1; j++) {
          if (stmt[j] === ">>" && identifier(stmt[j + 1]) && env.has(`string:${stmt[j + 1]}`)) {
            local.space = sum(local.space, factor(stmt[j + 1]!));
          }
        }
        const eq = stmt.indexOf("=");
        if (eq > 0 && identifier(stmt[eq - 1]) && !stmt.includes("[")) {
          const value = expression(stmt.slice(eq + 1), env);
          if (value) env.set(stmt[eq - 1]!, value);
        }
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
