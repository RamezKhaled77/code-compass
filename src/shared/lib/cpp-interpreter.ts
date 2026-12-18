/**
 * In-browser C++ interpreter for CP Judge & Visual Tracer.
 *
 * A pragmatic tree-walking interpreter for the subset of C++ used by typical
 * competitive-programming problems: int/long long/double/char/bool/string,
 * vector / unordered_map / map / C arrays, functions + recursion, cin/cout,
 * if/for/while/do-while, and the usual operators. It is NOT real g++/gdb — it
 * is an approximation that lets both Judge and Trace modes run with zero
 * backend. Real g++/gdb tracing remains available via the optional Docker
 * backend.
 *
 * The interpreter is pure logic (no DOM, no Node APIs) so it is SSR-safe and
 * only invoked from user actions.
 */
import type {
  SubmissionResponse,
  TestResult,
  TraceArray,
  TraceFrame,
  TraceLocal,
  TraceResponse,
  TraceStep,
  Verdict,
} from "@/shared/types/cp";

/* ------------------------------------------------------------------ *
 * Tokenizer
 * ------------------------------------------------------------------ */

type Tok = { t: string; v: string; line: number };

const KEYWORDS = new Set([
  "int",
  "long",
  "short",
  "double",
  "float",
  "char",
  "bool",
  "void",
  "unsigned",
  "signed",
  "const",
  "size_t",
  "string",
  "vector",
  "map",
  "unordered_map",
  "set",
  "unordered_set",
  "pair",
  "queue",
  "stack",
  "auto",
  "return",
  "if",
  "else",
  "for",
  "while",
  "do",
  "break",
  "continue",
  "struct",
  "class",
  "namespace",
  "using",
  "typedef",
  "sizeof",
  "true",
  "false",
  "nullptr",
]);

function tokenize(source: string): Tok[] {
  // Indexing past the end yields "" rather than undefined, which keeps the
  // scanner below free of end-of-input guards on every character read.
  const src = source;
  const at = (k: number): string => src[k] ?? "";
  const toks: Tok[] = [];
  let i = 0;
  let line = 1;
  const n = src.length;
  const push = (t: string, v: string) => toks.push({ t, v, line });
  const isIdStart = (c: string) => /[A-Za-z_$]/.test(c);
  const isId = (c: string) => /[A-Za-z0-9_$]/.test(c);
  const isDigit = (c: string) => c >= "0" && c <= "9";

  while (i < n) {
    const c = at(i);

    // newline
    if (c === "\n") {
      line++;
      i++;
      continue;
    }
    // whitespace
    if (c === " " || c === "\t" || c === "\r") {
      i++;
      continue;
    }

    // line comment
    if (c === "/" && at(i + 1) === "/") {
      while (i < n && at(i) !== "\n") i++;
      continue;
    }
    // block comment (preserve newlines for line counting)
    if (c === "/" && at(i + 1) === "*") {
      i += 2;
      while (i < n && !(at(i) === "*" && at(i + 1) === "/")) {
        if (at(i) === "\n") line++;
        i++;
      }
      i += 2;
      continue;
    }

    // preprocessor directive — skip to end of line but keep the newline
    if (c === "#") {
      while (i < n && at(i) !== "\n") i++;
      continue;
    }

    // identifier / keyword
    if (isIdStart(c)) {
      let s = "";
      while (i < n && isId(at(i))) s += at(i++);
      push(KEYWORDS.has(s) ? "kw" : "id", s);
      continue;
    }

    // number
    if (isDigit(c) || (c === "." && isDigit(at(i + 1)))) {
      let s = "";
      if (c === "0" && (at(i + 1) === "x" || at(i + 1) === "X")) {
        i += 2;
        while (i < n && /[0-9a-fA-F]/.test(at(i))) s += at(i++);
        push("num", String(parseInt(s, 16)));
      } else {
        let isFloat = false;
        while (i < n && (isDigit(at(i)) || at(i) === ".")) {
          if (at(i) === ".") isFloat = true;
          s += at(i++);
        }
        // suffixes
        while (i < n && /[fFuUlLdD]/.test(at(i))) {
          if (/[fFdD]/.test(at(i))) isFloat = true;
          i++;
        }
        push("num", isFloat ? s : s);
        (toks[toks.length - 1] as Tok & { f?: boolean }).f = isFloat;
      }
      continue;
    }

    // char literal
    if (c === "'") {
      i++;
      let ch: string;
      if (at(i) === "\\") {
        const e = at(i + 1);
        ch =
          {
            n: "\n",
            t: "\t",
            r: "\r",
            "0": "\0",
            "\\": "\\",
            "'": "'",
            '"': '"',
            a: "\x07",
            b: "\b",
            f: "\f",
            v: "\x0b",
          }[e] ?? e;
        i += 2;
      } else {
        ch = at(i);
        i++;
      }
      if (at(i) === "'") i++;
      push("char", ch);
      continue;
    }

    // string literal
    if (c === '"') {
      i++;
      let s = "";
      while (i < n && at(i) !== '"') {
        if (at(i) === "\\") {
          const e = at(i + 1);
          s +=
            {
              n: "\n",
              t: "\t",
              r: "\r",
              "0": "\0",
              "\\": "\\",
              "'": "'",
              '"': '"',
              a: "\x07",
              b: "\b",
              f: "\f",
              v: "\x0b",
            }[e] ?? e;
          i += 2;
        } else {
          s += at(i++);
        }
      }
      i++; // closing quote
      push("str", s);
      continue;
    }

    // operators / punctuation
    const three = src.slice(i, i + 3);
    const two = src.slice(i, i + 2);
    if (three === ">>=" || three === "<<=" || three === "..." || three === "<=>") {
      push("op", three);
      i += 3;
      continue;
    }
    if (
      [
        "->",
        "<<",
        ">>",
        "++",
        "--",
        "==",
        "!=",
        "<=",
        ">=",
        "&&",
        "||",
        "+=",
        "-=",
        "*=",
        "/=",
        "%=",
        "&=",
        "|=",
        "^=",
        "::",
      ].includes(two)
    ) {
      push("op", two);
      i += 2;
      continue;
    }
    if ("+-*/%=<>!&|^~?:;,.()[]{}".includes(c)) {
      push("op", c);
      i++;
      continue;
    }

    // unknown char — skip
    i++;
  }
  toks.push({ t: "eof", v: "", line });
  return toks;
}

/* ------------------------------------------------------------------ *
 * Parser  (recursive descent + Pratt for expressions)
 * ------------------------------------------------------------------ */

type Node = any;

class Parser {
  toks: Tok[];
  i = 0;
  funcs: Record<string, { params: { type: string; name: string }[]; body: Node; ret: string }> = {};
  globalDecls: Node[] = [];

  constructor(toks: Tok[]) {
    this.toks = toks;
  }

  peek(o = 0): Tok {
    return this.toks[this.i + o] ?? this.toks[this.toks.length - 1]!;
  }
  cur(): Tok {
    return this.toks[this.i] ?? this.toks[this.toks.length - 1]!;
  }
  next(): Tok {
    return this.toks[this.i++] ?? this.toks[this.toks.length - 1]!;
  }
  at(t: string, v?: string): boolean {
    const k = this.cur();
    return k.t === t && (v === undefined || k.v === v);
  }
  eat(t: string, v?: string): boolean {
    if (this.at(t, v)) {
      this.i++;
      return true;
    }
    return false;
  }
  expect(t: string, v?: string): Tok {
    if (!this.at(t, v))
      throw new Error(
        `parse error at line ${this.cur().line}: expected ${v ?? t}, got '${this.cur().v}'`,
      );
    return this.next();
  }

  // split a `>>` token into two `>` (for nested template close)
  private splitShift() {
    if (this.cur().t === "op" && this.cur().v === ">>") {
      this.toks[this.i] = { t: "op", v: ">", line: this.cur().line };
      this.toks.splice(this.i + 1, 0, { t: "op", v: ">", line: this.cur().line });
    }
  }

  parseProgram(): { funcs: Parser["funcs"]; globals: Node[] } {
    const globals: Node[] = this.globalDecls;
    while (!this.at("eof")) {
      if (this.at("kw", "using") || this.at("kw", "typedef")) {
        // skip to ;
        while (!this.at("op", ";") && !this.at("eof")) this.i++;
        this.eat("op", ";");
        continue;
      }
      const type = this.parseType();
      const name = this.expect("id").v;
      if (this.at("op", "(")) {
        const fn = this.parseFunction(type, name);
        this.funcs[name] = fn;
      } else {
        // global var decl — back up name as declarator
        const decl = this.parseDeclaratorRest(type, name);
        globals.push(decl);
        while (this.eat("op", ",")) {
          const nm = this.expect("id").v;
          globals.push(this.parseDeclaratorRest(type, nm));
        }
        this.expect("op", ";");
      }
    }
    return { funcs: this.funcs, globals };
  }

  private parseFunction(ret: string, name: string) {
    this.expect("op", "(");
    const params: { type: string; name: string }[] = [];
    if (!this.at("op", ")")) {
      do {
        if (this.at("kw", "void") && this.peek(1).t === "op" && this.peek(1).v === ")") {
          this.i++;
          break;
        }
        const pt = this.parseType();
        const pn = this.expect("id").v;
        // default value
        if (this.eat("op", "=")) this.parseExpr();
        params.push({ type: pt, name: pn });
      } while (this.eat("op", ","));
    }
    this.expect("op", ")");
    if (this.eat("op", ";")) return { params, body: null, ret }; // prototype
    const body = this.parseBlock();
    return { params, body, ret };
  }

  // ---- types ----
  parseType(): string {
    let unsigned = false;
    while (this.at("kw", "const") || this.at("kw", "unsigned") || this.at("kw", "signed")) {
      if (this.at("kw", "unsigned")) unsigned = true;
      this.i++;
    }
    let base: string;
    const k = this.cur();
    if (k.t === "kw" && k.v === "long") {
      this.i++;
      if (this.at("kw", "long")) {
        this.i++;
        base = "long long";
      } else if (this.at("kw", "int")) {
        this.i++;
        base = "long";
      } else base = "long";
    } else if (k.t === "kw" && k.v === "short") {
      this.i++;
      if (this.at("kw", "int")) this.i++;
      base = "short";
    } else if (
      k.t === "kw" &&
      ["int", "double", "float", "char", "bool", "void", "auto", "size_t", "string"].includes(k.v)
    ) {
      this.i++;
      base = k.v === "size_t" ? "long" : k.v;
    } else if (
      k.t === "kw" &&
      ["vector", "map", "unordered_map", "set", "unordered_set", "pair", "queue", "stack"].includes(
        k.v,
      )
    ) {
      this.i++;
      const args: string[] = [];
      if (this.eat("op", "<")) {
        do {
          this.splitShift();
          args.push(this.parseType());
        } while (this.eat("op", ","));
        this.splitShift();
        this.expect("op", ">");
      }
      base = `${k.v}<${args.join(",")}>`;
    } else {
      // maybe a user type / struct name (id) — treat as opaque
      if (k.t === "id") {
        this.i++;
        base = k.v;
      } else throw new Error(`parse error: expected type at line ${k.line}, got '${k.v}'`);
    }
    // pointer / reference decorators
    while (this.at("op", "*") || this.at("op", "&")) {
      base += this.cur().v;
      this.i++;
    }
    if (unsigned) base = "unsigned " + base;
    return base;
  }

  // declarator after the leading name has been consumed
  private parseDeclaratorRest(type: string, name: string): Node {
    let node: Node = { k: "declvar", type, name, line: this.cur().line };
    // array dims
    const dims: Node[] = [];
    while (this.eat("op", "[")) {
      const e = this.at("op", "]") ? null : this.parseExpr();
      this.expect("op", "]");
      dims.push(e);
    }
    // ctor-style init: name(args)
    if (this.at("op", "(")) {
      this.i++;
      const args: Node[] = [];
      if (!this.at("op", ")")) {
        do {
          args.push(this.parseExpr());
        } while (this.eat("op", ","));
      }
      this.expect("op", ")");
      node = { k: "declvar", type, name, ctor: args, dims, line: node.line };
      return node;
    }
    if (dims.length) {
      node = { k: "declvar", type, name, dims, line: node.line };
    }
    if (this.eat("op", "=")) {
      node.init = this.parseAssign();
    } else if (this.eat("op", "{")) {
      // brace init list
      const vals: Node[] = [];
      if (!this.at("op", "}")) {
        do {
          vals.push(this.parseAssign());
        } while (this.eat("op", ","));
      }
      this.expect("op", "}");
      node.initList = vals;
    }
    return node;
  }

  // ---- statements ----
  parseBlock(): Node {
    this.expect("op", "{");
    const stmts: Node[] = [];
    while (!this.at("op", "}") && !this.at("eof")) stmts.push(this.parseStmt());
    this.expect("op", "}");
    return { k: "block", stmts, line: this.cur().line };
  }

  parseStmt(): Node {
    const line = this.cur().line;
    if (this.at("op", "{")) return this.parseBlock();
    if (this.at("op", ";")) {
      this.i++;
      return { k: "empty", line };
    }
    if (this.at("kw", "return")) {
      this.i++;
      const e = this.at("op", ";") ? null : this.parseExpr();
      this.expect("op", ";");
      return { k: "return", e, line };
    }
    if (this.at("kw", "break")) {
      this.i++;
      this.expect("op", ";");
      return { k: "break", line };
    }
    if (this.at("kw", "continue")) {
      this.i++;
      this.expect("op", ";");
      return { k: "continue", line };
    }
    if (this.at("kw", "if")) return this.parseIf();
    if (this.at("kw", "for")) return this.parseFor();
    if (this.at("kw", "while")) return this.parseWhile();
    if (this.at("kw", "do")) return this.parseDo();
    if (this.isTypeStart()) {
      const decls: Node[] = [];
      const type = this.parseType();
      do {
        const name = this.expect("id").v;
        decls.push(this.parseDeclaratorRest(type, name));
      } while (this.eat("op", ","));
      this.expect("op", ";");
      return { k: "decl", decls, line };
    }
    if (this.at("kw", "using") || this.at("kw", "typedef")) {
      while (!this.at("op", ";") && !this.at("eof")) this.i++;
      this.eat("op", ";");
      return { k: "empty", line };
    }
    // expression statement
    const e = this.parseExpr();
    this.expect("op", ";");
    return { k: "exprstmt", e, line };
  }

  private isTypeStart(): boolean {
    const k = this.cur();
    if (k.t !== "kw") return false;
    return [
      "int",
      "long",
      "short",
      "double",
      "float",
      "char",
      "bool",
      "void",
      "unsigned",
      "signed",
      "const",
      "size_t",
      "string",
      "vector",
      "map",
      "unordered_map",
      "set",
      "unordered_set",
      "pair",
      "queue",
      "stack",
      "auto",
    ].includes(k.v);
  }

  private parseIf(): Node {
    const line = this.cur().line;
    this.i++; // if
    this.expect("op", "(");
    const cond = this.parseExpr();
    this.expect("op", ")");
    const then = this.parseStmt();
    let els: Node | null = null;
    if (this.eat("kw", "else")) els = this.parseStmt();
    return { k: "if", cond, then, els, line };
  }

  private parseFor(): Node {
    const line = this.cur().line;
    this.i++; // for
    this.expect("op", "(");
    let init: Node | null = null;
    if (!this.at("op", ";")) {
      if (this.isTypeStart()) {
        const type = this.parseType();
        const name = this.expect("id").v;
        const d = this.parseDeclaratorRest(type, name);
        const decls = [d];
        while (this.eat("op", ",")) {
          const nm = this.expect("id").v;
          decls.push(this.parseDeclaratorRest(type, nm));
        }
        init = { k: "decl", decls, line };
      } else {
        init = { k: "exprstmt", e: this.parseExpr(), line };
      }
    }
    this.expect("op", ";");
    const cond = this.at("op", ";") ? null : this.parseExpr();
    this.expect("op", ";");
    const upd = this.at("op", ")") ? null : this.parseExpr();
    this.expect("op", ")");
    const body = this.parseStmt();
    return { k: "for", init, cond, upd, body, line };
  }

  private parseWhile(): Node {
    const line = this.cur().line;
    this.i++;
    this.expect("op", "(");
    const cond = this.parseExpr();
    this.expect("op", ")");
    const body = this.parseStmt();
    return { k: "while", cond, body, line };
  }

  private parseDo(): Node {
    const line = this.cur().line;
    this.i++;
    const body = this.parseStmt();
    this.expect("kw", "while");
    this.expect("op", "(");
    const cond = this.parseExpr();
    this.expect("op", ")");
    this.expect("op", ";");
    return { k: "do", body, cond, line };
  }

  // ---- expressions (Pratt) ----
  parseExpr(): Node {
    return this.parseComma();
  }
  parseComma(): Node {
    const e = this.parseAssign();
    // comma operator (not arg separator) — keep minimal
    return e;
  }
  parseAssign(): Node {
    const line = this.cur().line;
    const left = this.parseTernary();
    const k = this.cur();
    if (
      k.t === "op" &&
      ["=", "+=", "-=", "*=", "/=", "%=", "<<=", ">>=", "&=", "|=", "^="].includes(k.v)
    ) {
      this.i++;
      const right = this.parseAssign();
      return { k: "assign", op: k.v, left, right, line };
    }
    return left;
  }
  parseTernary(): Node {
    const line = this.cur().line;
    const c = this.parseBinary(1);
    if (this.eat("op", "?")) {
      const t = this.parseAssign();
      this.expect("op", ":");
      const f = this.parseAssign();
      return { k: "ternary", c, t, f, line };
    }
    return c;
  }

  private BINOP: Record<string, number> = {
    "||": 1,
    "&&": 2,
    "|": 3,
    "^": 4,
    "&": 5,
    "==": 6,
    "!=": 6,
    "<": 7,
    "<=": 7,
    ">": 7,
    ">=": 7,
    "<<": 8,
    ">>": 8,
    "+": 9,
    "-": 9,
    "*": 10,
    "/": 10,
    "%": 10,
  };

  parseBinary(minbp: number): Node {
    let left = this.parseUnary();
    for (;;) {
      const k = this.cur();
      if (k.t !== "op" || !(k.v in this.BINOP)) break;
      const bp = this.BINOP[k.v];
      if (bp === undefined || bp < minbp) break;
      this.i++;
      const right = this.parseBinary(bp! + 1);
      left = { k: "bin", op: k.v, left, right, line: k.line };
    }
    return left;
  }

  parseUnary(): Node {
    const k = this.cur();
    if (k.t === "op" && ["!", "-", "+", "*", "&", "~"].includes(k.v)) {
      this.i++;
      return { k: "unary", op: k.v, e: this.parseUnary(), line: k.line };
    }
    if (k.t === "op" && (k.v === "++" || k.v === "--")) {
      this.i++;
      return { k: "preinc", op: k.v, e: this.parseUnary(), line: k.line };
    }
    if (k.t === "kw" && k.v === "sizeof") {
      this.i++;
      if (this.eat("op", "(")) {
        const t = this.parseType();
        this.expect("op", ")");
        return { k: "sizeof", type: t, line: k.line };
      }
      return { k: "sizeof", e: this.parseUnary(), line: k.line };
    }
    return this.parsePostfix();
  }

  parsePostfix(): Node {
    let e = this.parsePrimary();
    for (;;) {
      const k = this.cur();
      if (k.t === "op" && k.v === "(") {
        this.i++;
        const args: Node[] = [];
        if (!this.at("op", ")")) {
          do {
            args.push(this.parseAssign());
          } while (this.eat("op", ","));
        }
        this.expect("op", ")");
        e = { k: "call", callee: e, args, line: k.line };
      } else if (k.t === "op" && k.v === "[") {
        this.i++;
        const idx = this.parseExpr();
        this.expect("op", "]");
        e = { k: "index", obj: e, idx, line: k.line };
      } else if (k.t === "op" && (k.v === "." || k.v === "->")) {
        this.i++;
        const name = this.expect("id").v;
        e = { k: "member", obj: e, name, arrow: k.v === "->", line: k.line };
      } else if (k.t === "op" && (k.v === "++" || k.v === "--")) {
        this.i++;
        e = { k: "postinc", op: k.v, e, line: k.line };
      } else break;
    }
    return e;
  }

  parsePrimary(): Node {
    const k = this.cur();
    if (k.t === "num") {
      this.i++;
      const isFloat = (k as Tok & { f?: boolean }).f || k.v.includes(".");
      return {
        k: "num",
        v: isFloat ? parseFloat(k.v) : parseInt(k.v, 10),
        t: isFloat ? "double" : "int",
        line: k.line,
      };
    }
    if (k.t === "char") {
      this.i++;
      return { k: "char", v: k.v, line: k.line };
    }
    if (k.t === "str") {
      this.i++;
      return { k: "str", v: k.v, line: k.line };
    }
    if (k.t === "kw" && (k.v === "true" || k.v === "false")) {
      this.i++;
      return { k: "num", v: k.v === "true" ? 1 : 0, t: "bool", line: k.line };
    }
    if (k.t === "kw" && k.v === "nullptr") {
      this.i++;
      return { k: "num", v: 0, t: "ptr", line: k.line };
    }
    if (k.t === "id") {
      this.i++;
      return { k: "id", v: k.v, line: k.line };
    }
    if (k.t === "op" && k.v === "(") {
      this.i++;
      // cast? (type)expr — detect type keyword
      const e = this.parseExpr();
      this.expect("op", ")");
      return e;
    }
    if (k.t === "op" && k.v === "{") {
      this.i++;
      const vals: Node[] = [];
      if (!this.at("op", "}")) {
        do {
          vals.push(this.parseAssign());
        } while (this.eat("op", ","));
      }
      this.expect("op", "}");
      return { k: "initlist", vals, line: k.line };
    }
    throw new Error(`parse error at line ${k.line}: unexpected '${k.v}'`);
  }
}

/* ------------------------------------------------------------------ *
 * Interpreter
 * ------------------------------------------------------------------ */

type Value = { v: any; t: string };

class InterpError extends Error {}
class ReturnSignal {
  constructor(public val: Value) {}
}
class BreakSignal {}
class ContinueSignal {}
class LimitError extends Error {
  truncated = true;
}

const COUT = { __stream: "cout" };
const CIN = { __stream: "cin" };
const ENDL = { __manip: "endl" };

function toInt32(x: number): number {
  return x | 0;
}
function truthy(v: Value): boolean {
  return v.v !== 0 && v.v !== false && v.v !== "" && v.v !== null;
}

function isIntType(t: string): boolean {
  return /^(unsigned )?(int|long|long long|short|char|bool|size_t|unsigned int|unsigned long|unsigned short)$/.test(
    t.trim(),
  );
}

function elemType(t: string): string {
  // vector<int> -> int ; unordered_map<int,int> -> int (value)
  const m = t.match(/<(.*)>$/);
  if (!m) return "int";
  const parts = m[1]!.split(",");
  if (
    t.startsWith("vector") ||
    t.startsWith("set") ||
    t.startsWith("unordered_set") ||
    t.startsWith("queue") ||
    t.startsWith("stack")
  )
    return (parts[0] ?? "int").trim();
  if (t.startsWith("map") || t.startsWith("unordered_map") || t.startsWith("pair"))
    return parts[1]?.trim() ?? "int";
  return "int";
}
function keyType(t: string): string {
  const m = t.match(/<(.*)>$/);
  if (!m) return "int";
  const parts = m[1]!.split(",");
  if (t.startsWith("map") || t.startsWith("unordered_map") || t.startsWith("pair"))
    return (parts[0] ?? "int").trim();
  return "int";
}

function defaultVal(t: string): any {
  if (isIntType(t)) return 0;
  if (t === "double" || t === "float") return 0;
  if (t === "bool") return 0;
  if (t === "string") return "";
  if (t.startsWith("vector") || t.includes("[")) return [];
  if (
    t.startsWith("map") ||
    t.startsWith("unordered_map") ||
    t.startsWith("set") ||
    t.startsWith("unordered_set")
  )
    return new Map();
  if (t.startsWith("pair")) return { first: 0, second: 0 };
  return 0;
}

class InputStream {
  s: string;
  p = 0;
  constructor(s: string) {
    this.s = s;
  }
  skipWs() {
    while (this.p < this.s.length && /\s/.test(this.s[this.p] ?? "")) this.p++;
  }
  readToken(): string {
    this.skipWs();
    let t = "";
    while (this.p < this.s.length && !/\s/.test(this.s[this.p] ?? " ")) t += this.s[this.p++];
    return t;
  }
  readInt(): number {
    const t = this.readToken();
    if (t === "") return 0;
    return parseInt(t, 10);
  }
  readDouble(): number {
    const t = this.readToken();
    return t === "" ? 0 : parseFloat(t);
  }
  readChar(): number {
    this.skipWs();
    if (this.p >= this.s.length) return -1;
    return this.s.charCodeAt(this.p++);
  }
  readWord(): string {
    return this.readToken();
  }
  readLine(): string {
    this.skipWs();
    let t = "";
    while (this.p < this.s.length && this.s[this.p] !== "\n") t += this.s[this.p++];
    return t;
  }
}

interface VarSlot {
  type: string;
  value: any;
}
interface Frame {
  id: number;
  name: string;
  scopes: Map<string, VarSlot>[];
  currentLine: number;
  ret: string;
}

class Interp {
  parser: Parser;
  stdout = "";
  input: InputStream;
  trace: boolean;
  maxSteps: number;
  opBudget: number;
  steps: TraceStep[] = [];
  frames: Frame[] = [];
  globals: Map<string, VarSlot> = new Map();
  lastKey = "";
  frameSeq = 0;

  constructor(
    parser: Parser,
    input: string,
    opts: { trace: boolean; maxSteps: number; opBudget: number },
  ) {
    this.parser = parser;
    this.input = new InputStream(input);
    this.trace = opts.trace;
    this.maxSteps = opts.maxSteps;
    this.opBudget = opts.opBudget;
  }

  run(): {
    stdout: string;
    exitCode: number;
    error?: string;
    steps: TraceStep[];
    truncated: boolean;
  } {
    try {
      // Global declarations evaluate into the global scope before main runs.
      if (this.parser.globalDecls.length) {
        this.frames.push({
          id: 0,
          name: "::globals",
          scopes: [this.globals],
          currentLine: 0,
          ret: "void",
        });
        const wasTracing = this.trace;
        this.trace = false;
        try {
          for (const g of this.parser.globalDecls) this.execDeclStmt(g);
        } finally {
          this.trace = wasTracing;
          this.frames.pop();
        }
      }
      const main = this.parser.funcs["main"];
      if (!main) throw new InterpError("no main() function found");
      const ret = this.callFunction("main", main, []);
      return { stdout: this.stdout, exitCode: ret.v | 0, steps: this.steps, truncated: false };
    } catch (e) {
      if (e instanceof ReturnSignal) {
        return { stdout: this.stdout, exitCode: e.val.v | 0, steps: this.steps, truncated: false };
      }
      if (e instanceof LimitError) {
        return this.trace
          ? { stdout: this.stdout, exitCode: 0, steps: this.steps, truncated: true }
          : {
              stdout: this.stdout,
              exitCode: 0,
              steps: this.steps,
              truncated: true,
              error: "Time limit exceeded",
            };
      }
      if (e instanceof InterpError) {
        return {
          stdout: this.stdout,
          exitCode: 1,
          steps: this.steps,
          truncated: false,
          error: e.message,
        };
      }
      // unknown — treat as runtime error
      return {
        stdout: this.stdout,
        exitCode: 1,
        steps: this.steps,
        truncated: false,
        error: (e as Error).message,
      };
    }
  }

  private tick() {
    if (--this.opBudget <= 0) throw new LimitError("step limit");
  }

  private step(line: number) {
    if (!this.trace) return;
    const depth = this.frames.length;
    if (!depth) return;
    const top = this.frames[depth - 1];
    top!.currentLine = line;
    // Frame id keeps two different calls at the same depth/line distinct.
    const key = top!.id + ":" + line;
    if (key === this.lastKey) return;
    this.lastKey = key;
    if (this.steps.length >= this.maxSteps) throw new LimitError("trace cap");
    this.steps.push(this.snapshot());
  }

  private snapshot(): TraceStep {
    const frame = this.frames[this.frames.length - 1];
    const locals: TraceLocal[] = [];
    const arrays: TraceArray[] = [];
    for (let s = frame!.scopes.length - 1; s >= 0; s--) {
      for (const [name, slot] of frame!.scopes[s]!) {
        if (name.startsWith("__")) continue;
        locals.unshift({ name, type: slot.type, value: this.formatLocal(slot.value, slot.type) });
        const arr = this.containerValues(slot.value, slot.type);
        if (arr) arrays.unshift({ name, type: slot.type, values: arr });
      }
    }
    // remove duplicate locals (inner shadows outer) — keep first occurrence
    const seen = new Set<string>();
    const dedupLocals = locals.filter((l) => (seen.has(l.name) ? false : (seen.add(l.name), true)));
    const seenA = new Set<string>();
    const dedupArrays = arrays.filter((a) =>
      seenA.has(a.name) ? false : (seenA.add(a.name), true),
    );
    // Top frame first, matching the call-stack panel's expectation.
    const stack: TraceFrame[] = this.frames
      .map((f) => ({ function: f.name, line: f.currentLine }))
      .reverse();
    return {
      step: this.steps.length,
      line: frame!.currentLine,
      function: frame!.name,
      locals: dedupLocals,
      stack,
      arrays: dedupArrays,
    };
  }

  private formatLocal(value: any, t: string): string {
    if (value === null) return "null";
    if (value === COUT) return "ostream";
    if (value === CIN) return "istream";
    if (value === ENDL) return "endl";
    if (t === "char") return `${value} '${String.fromCharCode(value)}'`;
    if (t === "bool") return value ? "true" : "false";
    if (t === "string") return `"${value}"`;
    if (t === "double" || t === "float") return String(value);
    if (isIntType(t)) return String(value);
    if (t.startsWith("vector") || t.includes("[")) {
      const vals = this.containerValues(value, t);
      return vals ? `{${vals.join(", ")}}` : "{}";
    }
    if (t.startsWith("unordered_map") || t.startsWith("map")) {
      if (value instanceof Map) {
        const e: string[] = [];
        for (const [k, v] of value) e.push(`[${k}]=${v}`);
        return `{${e.join(", ")}}`;
      }
      return "{}";
    }
    if (t === "iterator") {
      if (!value || value.end) return "end";
      return `${value.key} -> ${value.map.get(value.key)}`;
    }
    return String(value);
  }

  private containerValues(value: any, t: string): (string | number)[] | null {
    if (value === null) return null;
    if (Array.isArray(value)) return value.map((x) => (typeof x === "number" ? x : String(x)));
    if (t.startsWith("unordered_map") || t.startsWith("map")) {
      if (value instanceof Map) {
        const out: string[] = [];
        for (const [k, v] of value) out.push(`${k}->${v}`);
        return out;
      }
      return null;
    }
    if (t.startsWith("vector") || t.includes("[")) {
      if (Array.isArray(value)) return value.map((x) => (typeof x === "number" ? x : String(x)));
    }
    return null;
  }

  // ---- scope ----
  private pushFrame(name: string, ret: string) {
    this.frames.push({ id: ++this.frameSeq, name, scopes: [new Map()], currentLine: 0, ret });
  }
  private popFrame() {
    this.frames.pop();
    this.lastKey = "";
  }
  private curScope(): Map<string, VarSlot> {
    const f = this.frames[this.frames.length - 1]!;
    return f.scopes[f.scopes.length - 1]!;
  }
  private declare(name: string, type: string, value: any) {
    this.curScope().set(name, { type, value });
  }
  private lookup(name: string): VarSlot | null {
    const f = this.frames[this.frames.length - 1];
    if (f) {
      for (let s = f.scopes.length - 1; s >= 0; s--)
        if (f.scopes[s]!.has(name)) return f.scopes[s]!.get(name)!;
    }
    if (this.globals.has(name)) return this.globals.get(name)!;
    return null;
  }

  // ---- function call ----
  callFunction(name: string, fn: { params: any[]; body: Node; ret: string }, args: Value[]): Value {
    this.tick();
    this.pushFrame(name, fn.ret);
    for (let i = 0; i < fn.params.length; i++) {
      const p = fn.params[i];
      const v = i < args.length ? args[i] : { v: defaultVal(p.type), t: p.type };
      this.declare(p.name, p.type, this.coerce(v!.v, p.type));
    }
    // step at function entry (first line of body)
    const body = fn.body;
    if (body && body.stmts.length) {
      this.step(body.stmts[0].line);
    } else if (body) {
      this.step(body.line);
    }
    let ret: Value = { v: defaultVal(fn.ret), t: fn.ret };
    try {
      this.execBlock(body);
    } catch (e) {
      if (e instanceof ReturnSignal) ret = e.val;
      else {
        this.popFrame();
        throw e;
      }
    }
    this.popFrame();
    return ret;
  }

  private coerce(v: any, t: string): any {
    if (isIntType(t) && t.includes("char"))
      return typeof v === "number" ? v : typeof v === "string" ? v.charCodeAt(0) : 0;
    if (
      isIntType(t) &&
      (t.includes("int") ||
        t.includes("long") ||
        t.includes("short") ||
        t.includes("bool") ||
        t.includes("size_t") ||
        t.includes("unsigned"))
    ) {
      if (typeof v === "number") return t.includes("long") ? Math.trunc(v) : toInt32(v);
      if (typeof v === "string") return parseInt(v, 10) || 0;
      return v | 0;
    }
    if (t === "double" || t === "float") return typeof v === "number" ? v : parseFloat(v);
    if (t === "string") return String(v);
    if (t.startsWith("vector") || t.includes("[")) return Array.isArray(v) ? v : v;
    return v;
  }

  // ---- statements ----
  execBlock(block: Node) {
    if (!block) return;
    const frame = this.frames[this.frames.length - 1];
    frame!.scopes.push(new Map());
    try {
      for (const s of block.stmts) this.execStmt(s);
    } finally {
      frame!.scopes.pop();
    }
  }

  execStmt(s: Node) {
    this.tick();
    switch (s.k) {
      case "empty":
        return;
      case "block":
        this.step(s.line);
        this.execBlock(s);
        return;
      case "decl":
        this.step(s.line);
        for (const d of s.decls) this.execDeclStmt(d);
        return;
      case "exprstmt":
        this.step(s.line);
        this.eval(s.e);
        return;
      case "return":
        this.step(s.line);
        {
          const v = s.e
            ? this.eval(s.e)
            : {
                v: defaultVal(this.frames[this.frames.length - 1]!.ret),
                t: this.frames[this.frames.length - 1]!.ret,
              };
          throw new ReturnSignal(v);
        }
      case "break":
        this.step(s.line);
        throw new BreakSignal();
      case "continue":
        this.step(s.line);
        throw new ContinueSignal();
      case "if": {
        this.step(s.line);
        if (truthy(this.eval(s.cond))) this.execStmt(s.then);
        else if (s.els) this.execStmt(s.els);
        return;
      }
      case "while": {
        this.step(s.line);
        while (truthy(this.eval(s.cond))) {
          this.step(s.line);
          try {
            this.execStmt(s.body);
          } catch (e) {
            if (e instanceof BreakSignal) break;
            if (e instanceof ContinueSignal) continue;
            throw e;
          }
          this.step(s.line);
        }
        return;
      }
      case "do": {
        this.step(s.line);
        do {
          try {
            this.execStmt(s.body);
          } catch (e) {
            if (e instanceof BreakSignal) break;
            if (e instanceof ContinueSignal) {
              /* fall to cond */
            } else throw e;
          }
          this.step(s.line);
        } while (truthy(this.eval(s.cond)));
        return;
      }
      case "for": {
        this.step(s.line);
        const frame = this.frames[this.frames.length - 1];
        frame!.scopes.push(new Map());
        try {
          if (s.init) this.execStmt(s.init);
          for (;;) {
            this.step(s.line);
            if (s.cond && !truthy(this.eval(s.cond))) break;
            try {
              this.execStmt(s.body);
            } catch (e) {
              if (e instanceof BreakSignal) break;
              if (e instanceof ContinueSignal) {
                /* update */
              } else throw e;
            }
            this.step(s.line);
            if (s.upd) this.eval(s.upd);
          }
        } finally {
          frame!.scopes.pop();
        }
        return;
      }
    }
  }

  execDeclStmt(d: Node) {
    let value: any;
    let t = d.type;
    if (d.dims && d.dims.length) {
      // C array
      const size = d.dims[0] ? this.eval(d.dims[0]).v : 0;
      let init: any[] = [];
      if (d.initList) init = d.initList.map((e: Node) => this.eval(e).v);
      const len = Math.max(size, init.length);
      value = new Array(len).fill(0);
      for (let i = 0; i < init.length; i++) value[i] = init[i];
      t = t + "[]";
    } else if (d.ctor) {
      // vector<T> a(n) or vector<T> a(n, val)
      if (t.startsWith("vector")) {
        const et = elemType(t);
        const n = d.ctor.length ? this.eval(d.ctor[0]).v : 0;
        value = new Array(Math.max(0, n)).fill(defaultVal(et));
        if (d.ctor.length > 1) value.fill(this.coerce(this.eval(d.ctor[1]).v, et));
      } else if (t === "string") {
        value = d.ctor.length ? String(this.eval(d.ctor[0]).v) : "";
      } else {
        // scalar ctor int x(5)
        value = this.coerce(this.eval(d.ctor[0]).v, t);
      }
    } else if (d.initList) {
      if (t.startsWith("vector")) {
        value = d.initList.map((e: Node) => this.coerce(this.eval(e).v, elemType(t)));
      } else if (t === "string") {
        value = d.initList.map((e: Node) => String(this.eval(e).v)).join("");
      } else {
        value = d.initList.length ? this.coerce(this.eval(d.initList[0]).v, t) : defaultVal(t);
      }
    } else if (d.init) {
      const iv = this.eval(d.init);
      value = this.coerce(iv.v, t);
      // auto inference
      if (t === "auto") t = iv.t;
    } else {
      value = defaultVal(t);
    }
    this.declare(d.name, t, value);
  }

  // ---- expressions ----
  eval(node: Node): Value {
    this.tick();
    switch (node.k) {
      case "num":
        return { v: node.v, t: node.t };
      case "char":
        return { v: node.v.charCodeAt(0), t: "char" };
      case "str":
        return { v: node.v, t: "string" };
      case "id":
        return this.evalId(node);
      case "bin":
        return this.evalBin(node);
      case "unary":
        return this.evalUnary(node);
      case "assign":
        return this.evalAssign(node);
      case "ternary":
        return truthy(this.eval(node.c)) ? this.eval(node.t) : this.eval(node.f);
      case "call":
        return this.evalCall(node);
      case "index":
        return this.evalIndex(node);
      case "member":
        return this.evalMember(node);
      case "postinc":
        return this.evalIncDec(node, false);
      case "preinc":
        return this.evalIncDec(node, true);
      case "initlist":
        return { v: node.vals.map((e: Node) => this.eval(e).v), t: "initlist" };
      case "sizeof":
        return { v: 4, t: "int" };
      default:
        throw new InterpError("unknown expr " + node.k);
    }
  }

  private evalId(node: Node): Value {
    const name = node.v;
    if (name === "cout") return { v: COUT, t: "ostream" };
    if (name === "cin") return { v: CIN, t: "istream" };
    if (name === "endl") return { v: ENDL, t: "manip" };
    if (name === "true" || name === "false") return { v: name === "true" ? 1 : 0, t: "bool" };
    const slot = this.lookup(name);
    if (slot) return { v: slot.value, t: slot.type };
    // maybe a type used as value (string(), vector()...) -> default
    if (name === "string") return { v: "", t: "string" };
    throw new InterpError(`'${name}' was not declared (line ${node.line})`);
  }

  private evalBin(node: Node): Value {
    // stream operators
    const l = this.eval(node.left);
    if (node.op === "<<" && l.v === COUT) {
      const r = this.eval(node.right);
      this.stdout += this.formatForCout(r);
      return { v: COUT, t: "ostream" };
    }
    if (node.op === ">>" && l.v === CIN) {
      this.readInto(node.right);
      return { v: CIN, t: "istream" };
    }
    const r = this.eval(node.right);
    // iterator equality
    if ((l.t === "iterator" || r.t === "iterator") && (node.op === "==" || node.op === "!=")) {
      const eq = this.iterEq(l, r);
      return { v: node.op === "==" ? (eq ? 1 : 0) : eq ? 0 : 1, t: "bool" };
    }
    const a = l.v;
    const b = r.v;
    let v: any;
    let t = "int";
    switch (node.op) {
      case "+":
        v = a + b;
        t =
          l.t === "double" || r.t === "double"
            ? "double"
            : l.t === "string" || r.t === "string"
              ? "string"
              : "int";
        break;
      case "-":
        v = a - b;
        break;
      case "*":
        v = a * b;
        break;
      case "/":
        if (b === 0) throw new InterpError("division by zero");
        v = isIntType(l.t) && isIntType(r.t) ? Math.trunc(a / b) : a / b;
        t = l.t === "double" || r.t === "double" ? "double" : "int";
        break;
      case "%":
        if (b === 0) throw new InterpError("modulo by zero");
        v = a - Math.trunc(a / b) * b;
        t = "int";
        break;
      case "==":
        v = a === b ? 1 : 0;
        t = "bool";
        break;
      case "!=":
        v = a !== b ? 1 : 0;
        t = "bool";
        break;
      case "<":
        v = a < b ? 1 : 0;
        t = "bool";
        break;
      case "<=":
        v = a <= b ? 1 : 0;
        t = "bool";
        break;
      case ">":
        v = a > b ? 1 : 0;
        t = "bool";
        break;
      case ">=":
        v = a >= b ? 1 : 0;
        t = "bool";
        break;
      case "&&":
        v = truthy(l) && truthy(r) ? 1 : 0;
        t = "bool";
        break;
      case "||":
        v = truthy(l) || truthy(r) ? 1 : 0;
        t = "bool";
        break;
      case "&":
        v = a & b;
        break;
      case "|":
        v = a | b;
        break;
      case "^":
        v = a ^ b;
        break;
      case "<<":
        v = a << b;
        break;
      case ">>":
        v = a >> b;
        break;
      default:
        throw new InterpError("bad op " + node.op);
    }
    if (
      t === "int" &&
      isIntType(l.t) &&
      isIntType(r.t) &&
      (node.op === "+" ||
        node.op === "-" ||
        node.op === "*" ||
        node.op === "<<" ||
        node.op === ">>" ||
        node.op === "&" ||
        node.op === "|" ||
        node.op === "^")
    ) {
      v = toInt32(v);
    }
    return { v, t };
  }

  private iterEq(a: Value, b: Value): boolean {
    const x = a.v;
    const y = b.v;
    if (!x || !y) return !x && !y;
    if (x.end || y.end) return x.end && y.end;
    return x.key === y.key && x.map === y.map;
  }

  private evalUnary(node: Node): Value {
    const e = this.eval(node.e);
    switch (node.op) {
      case "-":
        return { v: -e.v, t: e.t };
      case "+":
        return e;
      case "!":
        return { v: truthy(e) ? 0 : 1, t: "bool" };
      case "~":
        return { v: ~e.v, t: e.t };
      case "*": // deref (pointer) — treat like value
        return e;
      case "&": // address-of — return as-is
        return e;
      default:
        throw new InterpError("bad unary " + node.op);
    }
  }

  private evalIncDec(node: Node, pre: boolean): Value {
    const ref = this.resolveRef(node.e);
    const old = ref.get();
    const nv = node.op === "++" ? old + 1 : old - 1;
    ref.set(nv);
    return { v: pre ? nv : old, t: ref.type };
  }

  private evalAssign(node: Node): Value {
    const ref = this.resolveRef(node.left);
    if (node.op === "=") {
      const rv = this.eval(node.right);
      const cv = this.coerce(rv.v, ref.type);
      ref.set(cv);
      return { v: cv, t: ref.type };
    }
    const cur = ref.get();
    const rv = this.eval(node.right);
    let nv: any;
    switch (node.op) {
      case "+=":
        nv = cur + rv.v;
        break;
      case "-=":
        nv = cur - rv.v;
        break;
      case "*=":
        nv = cur * rv.v;
        break;
      case "/=":
        if (rv.v === 0) throw new InterpError("division by zero");
        nv = isIntType(ref.type) ? Math.trunc(cur / rv.v) : cur / rv.v;
        break;
      case "%=":
        if (rv.v === 0) throw new InterpError("modulo by zero");
        nv = cur - Math.trunc(cur / rv.v) * rv.v;
        break;
      case "<<=":
        nv = cur << rv.v;
        break;
      case ">>=":
        nv = cur >> rv.v;
        break;
      case "&=":
        nv = cur & rv.v;
        break;
      case "|=":
        nv = cur | rv.v;
        break;
      case "^=":
        nv = cur ^ rv.v;
        break;
      default:
        throw new InterpError("bad assign " + node.op);
    }
    if (isIntType(ref.type)) nv = toInt32(nv);
    ref.set(nv);
    return { v: nv, t: ref.type };
  }

  // lvalue reference
  private resolveRef(node: Node): { get: () => any; set: (v: any) => void; type: string } {
    if (node.k === "id") {
      const slot = this.lookup(node.v);
      if (!slot) throw new InterpError(`'${node.v}' was not declared (line ${node.line})`);
      return {
        get: () => slot.value,
        set: (v) => {
          slot.value = v;
        },
        type: slot.type,
      };
    }
    if (node.k === "index") {
      const obj = this.eval(node.obj);
      const idx = this.eval(node.idx).v;
      if (Array.isArray(obj.v)) {
        const arr = obj.v;
        if (idx < 0 || idx >= arr.length)
          throw new InterpError(`array index ${idx} out of bounds [0..${arr.length})`);
        const et = elemType(obj.t);
        return {
          get: () => arr[idx],
          set: (v) => {
            arr[idx] = this.coerce(v, et);
          },
          type: et,
        };
      }
      if (obj.v instanceof Map) {
        const m = obj.v;
        const kt = keyType(obj.t);
        const vt = elemType(obj.t);
        return {
          get: () => (m.has(idx) ? m.get(idx) : defaultVal(vt)),
          set: (v) => {
            m.set(idx, this.coerce(v, vt));
          },
          type: vt,
        };
      }
      if (typeof obj.v === "string") {
        return {
          get: () => obj.v.charCodeAt(idx) || 0,
          set: (v) => {
            const s = obj.v.split("");
            s[idx] = String.fromCharCode(v);
            obj.v = s.join("");
          },
          type: "char",
        };
      }
      throw new InterpError("cannot index " + obj.t);
    }
    if (node.k === "member") {
      const obj = this.eval(node.obj);
      if (obj.t === "iterator") {
        const it = obj.v;
        if (node.name === "second")
          return {
            get: () => it.map.get(it.key),
            set: () => {},
            type: elemType("unordered_map<,>"),
          };
        if (node.name === "first") return { get: () => it.key, set: () => {}, type: "int" };
      }
      throw new InterpError(`cannot take member '${node.name}' of ${obj.t}`);
    }
    // fallback: temporary cell
    const v = this.eval(node);
    const cell = { value: v.v };
    return {
      get: () => cell.value,
      set: (nv) => {
        cell.value = nv;
      },
      type: v.t,
    };
  }

  private evalIndex(node: Node): Value {
    const ref = this.resolveRef(node);
    return { v: ref.get(), t: ref.type };
  }

  private evalMember(node: Node): Value {
    const obj = this.eval(node.obj);
    if (obj.t === "iterator") {
      const it = obj.v;
      if (node.name === "second") return { v: it.map.get(it.key), t: "int" };
      if (node.name === "first") return { v: it.key, t: "int" };
    }
    if (obj.v instanceof Map) {
      // m.size() handled in call; bare .size not supported
    }
    throw new InterpError(`cannot access member '${node.name}' (line ${node.line})`);
  }

  private evalCall(node: Node): Value {
    const callee = node.callee;
    // method call: callee is member
    if (callee.k === "member") {
      return this.evalMethod(callee.obj, callee.name, node.args, callee.arrow);
    }
    if (callee.k === "id") {
      const name = callee.v;
      // built-in free functions
      const args = node.args.map((a: Node) => this.eval(a));
      switch (name) {
        case "abs":
          return { v: Math.abs(args[0].v), t: args[0].t };
        case "max":
          return { v: Math.max(...args.map((a: Value) => a.v)), t: "int" };
        case "min":
          return { v: Math.min(...args.map((a: Value) => a.v)), t: "int" };
        case "swap": {
          const a = this.resolveRef(node.args[0]);
          const b = this.resolveRef(node.args[1]);
          const t = a.get();
          a.set(b.get());
          b.set(t);
          return { v: t, t: a.type };
        }
        case "sqrt":
          return { v: Math.sqrt(args[0].v), t: "double" };
        case "pow":
          return { v: Math.pow(args[0].v, args[1].v), t: "double" };
        case "to_string":
          return { v: String(args[0].v), t: "string" };
        case "stoi":
        case "atoi":
          return { v: parseInt(args[0].v, 10) || 0, t: "int" };
        case "stoll":
          return { v: parseInt(args[0].v, 10) || 0, t: "long long" };
        case "exit":
          throw new ReturnSignal({ v: args[0]?.v ?? 0, t: "int" });
        case "memset": {
          const a = this.resolveRef(node.args[0]);
          const val = args[1].v;
          const cnt = args[2].v;
          const arr = a.get();
          if (Array.isArray(arr)) for (let i = 0; i < cnt && i < arr.length; i++) arr[i] = val;
          return { v: arr, t: a.type };
        }
        case "fill": {
          const a = this.resolveRef(node.args[0]);
          const val = args[1].v;
          const arr = a.get();
          if (Array.isArray(arr)) arr.fill(val);
          return { v: arr, t: a.type };
        }
        case "sort": {
          const a = this.resolveRef(node.args[0]);
          const arr = a.get();
          if (Array.isArray(arr)) arr.sort((x: number, y: number) => x - y);
          return { v: arr, t: a.type };
        }
      }
      // user function
      const fn = this.parser.funcs[name];
      if (fn) {
        if (this.frames.length > 4000) throw new InterpError("stack overflow (recursion too deep)");
        return this.callFunction(name, fn, args);
      }
      throw new InterpError(`call to unknown function '${name}' (line ${node.line})`);
    }
    throw new InterpError("unsupported call");
  }

  private evalMethod(objNode: Node, name: string, args: Node[], arrow: boolean): Value {
    const obj = this.eval(objNode);
    const o = obj.v;
    if (Array.isArray(o)) {
      switch (name) {
        case "size":
        case "length":
          return { v: o.length, t: "int" };
        case "empty":
          return { v: o.length === 0 ? 1 : 0, t: "bool" };
        case "push_back":
          o.push(this.coerce(this.eval(args[0]).v, elemType(obj.t)));
          return { v: o, t: obj.t };
        case "pop_back":
          o.pop();
          return { v: o, t: obj.t };
        case "back":
          return { v: o[o.length - 1], t: elemType(obj.t) };
        case "front":
          return { v: o[0], t: elemType(obj.t) };
        case "clear":
          o.length = 0;
          return { v: o, t: obj.t };
        case "resize": {
          const n = this.eval(args[0]).v;
          const et = elemType(obj.t);
          while (o.length < n) o.push(defaultVal(et));
          while (o.length > n) o.pop();
          return { v: o, t: obj.t };
        }
      }
    }
    if (o instanceof Map) {
      switch (name) {
        case "size":
          return { v: o.size, t: "int" };
        case "empty":
          return { v: o.size === 0 ? 1 : 0, t: "bool" };
        case "end":
          return { v: { end: true, map: o }, t: "iterator" };
        case "begin":
          return { v: { end: o.size === 0, map: o, key: o.keys().next().value }, t: "iterator" };
        case "find": {
          const k = this.eval(args[0]).v;
          return {
            v: o.has(k) ? { map: o, key: k, end: false } : { end: true, map: o },
            t: "iterator",
          };
        }
        case "count": {
          const k = this.eval(args[0]).v;
          return { v: o.has(k) ? 1 : 0, t: "int" };
        }
        case "erase": {
          const k = this.eval(args[0]).v;
          o.delete(k);
          return { v: o.size, t: "int" };
        }
        case "clear":
          o.clear();
          return { v: o, t: obj.t };
        case "insert": {
          /* pair */ const p = this.eval(args[0]);
          if (p.v && p.v.first !== undefined) o.set(p.v.first, p.v.second);
          return { v: o, t: obj.t };
        }
      }
    }
    if (typeof o === "string") {
      switch (name) {
        case "size":
        case "length":
          return { v: o.length, t: "int" };
        case "empty":
          return { v: o.length === 0 ? 1 : 0, t: "bool" };
        case "substr": {
          const start = args.length ? this.eval(args[0]).v : 0;
          const len = args.length > 1 ? this.eval(args[1]).v : o.length - start;
          return { v: o.substr(start, len), t: "string" };
        }
        case "push_back": {
          const c = this.eval(args[0]).v;
          const ref = this.resolveRef(objNode);
          const ns = o + String.fromCharCode(c);
          ref.set(ns);
          return { v: ns, t: obj.t };
        }
        case "clear": {
          /* mutate slot */ const ref = this.resolveRef(objNode);
          ref.set("");
          return { v: "", t: "string" };
        }
        case "c_str":
          return { v: o, t: "string" };
        case "find": {
          const k = this.eval(args[0]).v;
          return { v: o.indexOf(k), t: "int" };
        }
      }
    }
    throw new InterpError(
      `no method '${name}' on ${obj.t} (line ${args.length ? args[0].line : "?"})`,
    );
  }

  private formatForCout(v: Value): string {
    if (v.v === ENDL || v.t === "manip") return "\n";
    if (v.v === COUT || v.v === CIN) return "";
    if (v.t === "char") return String.fromCharCode(v.v);
    if (v.t === "bool") return v.v ? "1" : "0";
    if (v.t === "string") return String(v.v);
    if (v.t === "double" || v.t === "float") return String(v.v);
    return String(v.v | 0);
  }

  private readInto(target: Node) {
    const ref = this.resolveRef(target);
    const t = ref.type;
    let v: any;
    if (t === "char") v = this.input.readChar();
    else if (t === "string") v = this.input.readWord();
    else if (t === "double" || t === "float") v = this.input.readDouble();
    else v = this.input.readInt();
    ref.set(v);
  }
}

/* ------------------------------------------------------------------ *
 * Public API
 * ------------------------------------------------------------------ */

function parse(code: string): Parser {
  const toks = tokenize(code);
  const p = new Parser(toks);
  p.parseProgram();
  return p;
}

export function judgeCode(
  code: string,
  tests: { input: string; expected: string; hidden?: boolean }[],
): SubmissionResponse {
  const compilerOutput = "";
  let parser: Parser;
  try {
    parser = parse(code);
  } catch (e) {
    return { verdict: "CE", compiler_output: (e as Error).message, results: [] };
  }
  const results: TestResult[] = [];
  let verdict: Verdict = "AC";
  for (let idx = 0; idx < tests.length; idx++) {
    const test = tests[idx]!;
    const interp = new Interp(parser, test.input, {
      trace: false,
      maxSteps: 0,
      opBudget: 5_000_000,
    });
    const r = interp.run();
    let status: Verdict;
    if (r.truncated) status = "TLE";
    else if (r.error) status = "RE";
    else if (normalize(r.stdout) === normalize(test.expected)) status = "AC";
    else status = "WA";
    if (status !== "AC" && verdict === "AC") verdict = status;
    results.push({
      index: idx,
      status,
      hidden: !!test.hidden,
      input: test.hidden ? null : test.input,
      expected: test.hidden ? null : test.expected,
      actual: test.hidden ? null : r.stdout,
      stderr: r.error ?? "",
      exit_code: r.exitCode,
      output_truncated: false,
    });
  }
  return { verdict, compiler_output: compilerOutput, results };
}

export function traceCode(code: string, input: string, maxSteps = 2000): TraceResponse {
  let parser: Parser;
  try {
    parser = parse(code);
  } catch (e) {
    return {
      steps: [],
      truncated: false,
      stdout: "",
      verdict: "CE",
      compiler_output: (e as Error).message,
      error: "Compile error",
    };
  }
  const interp = new Interp(parser, input, { trace: true, maxSteps, opBudget: 2_000_000 });
  const r = interp.run();
  return {
    steps: r.steps,
    truncated: r.truncated,
    stdout: r.stdout,
    source: code,
    ...(r.error ? { error: r.error } : {}),
  };
}

function normalize(text: string): string {
  const lines = text
    .replace("\r\n", "\n")
    .split("\n")
    .map((l) => l.replace(/\s+$/, ""));
  while (lines.length && lines[lines.length - 1] === "") lines.pop();
  return lines.join("\n");
}
