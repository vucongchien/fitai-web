// Safe AST formula interpreter matching DATN(AI)/exercise_evaluator.py FormulaEngine

export interface KeypointLike {
  index?: number;
  x: number;
  y: number;
  visibility: number;
}

export interface FormulaComputeConfig {
  op?: string;
  formula: string;
  side_mode?: string;
  unit?: string;
  joint?: number;
  mirror_joint?: number;
  joints?: number[];
  mirror_joints?: number[];
  joints_a?: number[];
  mirror_joints_a?: number[];
  joints_b?: number[];
  mirror_joints_b?: number[];
  ref_joints?: number[];
  ref_mirror_joints?: number[];
  fallback_joints?: number[];
  fallback_mirror_joints?: number[];
}

export interface FormulaContext {
  confThres?: number;
  baselinesY?: Record<number, number>;
  facingDir?: number;
}

class MissingKeypointError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MissingKeypointError";
  }
}

class Vec2 {
  constructor(
    readonly x: number,
    readonly y: number,
  ) {}

  add(other: Vec2): Vec2 {
    return new Vec2(this.x + other.x, this.y + other.y);
  }

  sub(other: Vec2): Vec2 {
    return new Vec2(this.x - other.x, this.y - other.y);
  }

  neg(): Vec2 {
    return new Vec2(-this.x, -this.y);
  }
}

class KeypointView {
  minConf = 1.0;

  constructor(
    private readonly kpts: readonly KeypointLike[],
    private readonly confThres: number,
    private readonly indexMap: ReadonlyMap<number, number>,
    private readonly midpointMap: ReadonlyMap<number, number>,
  ) {}

  private raw(idx: number): [number, number, number] {
    if (idx < 0 || idx >= this.kpts.length) {
      return [0, 0, 0];
    }
    const p = this.kpts[idx];
    if (!p) {
      return [0, 0, 0];
    }
    return [p.x, p.y, p.visibility];
  }

  get(idx: number): Vec2 {
    const realIdx = this.indexMap.get(idx) ?? idx;
    const mirrorIdx = this.midpointMap.get(realIdx);
    if (mirrorIdx !== undefined) {
      const [x1, y1, c1] = this.raw(realIdx);
      const [x2, y2, c2] = this.raw(mirrorIdx);
      if (c1 >= this.confThres && c2 >= this.confThres) {
        const avgConf = 0.5 * (c1 + c2);
        this.minConf = Math.min(this.minConf, avgConf);
        return new Vec2(0.5 * (x1 + x2), 0.5 * (y1 + y2));
      }
      if (c1 >= this.confThres) {
        this.minConf = Math.min(this.minConf, c1);
        return new Vec2(x1, y1);
      }
      if (c2 >= this.confThres) {
        this.minConf = Math.min(this.minConf, c2);
        return new Vec2(x2, y2);
      }
      throw new MissingKeypointError(`Joints ${realIdx}/${mirrorIdx} below threshold`);
    }

    const [x, y, c] = this.raw(realIdx);
    if (c < this.confThres) {
      throw new MissingKeypointError(`Joint ${realIdx} below threshold`);
    }
    this.minConf = Math.min(this.minConf, c);
    return new Vec2(x, y);
  }
}

class BaselineView {
  constructor(private readonly baselines: Readonly<Record<number, number>>) {}

  get(idx: number): number {
    const val = this.baselines[idx];
    if (val === undefined || !Number.isFinite(val)) {
      throw new MissingKeypointError(`Baseline missing for joint ${idx}`);
    }
    return val;
  }
}

type EvalValue = number | boolean | Vec2 | number[] | KeypointView | BaselineView;

function toPair(val: EvalValue): [number, number] {
  if (val instanceof Vec2) {
    return [val.x, val.y];
  }
  if (Array.isArray(val) && val.length >= 2) {
    return [Number(val[0]), Number(val[1])];
  }
  throw new Error("Expected Vec2 or 2-element array");
}

function toNum(val: EvalValue): number {
  if (typeof val === "number") {
    return val;
  }
  if (typeof val === "boolean") {
    return val ? 1 : 0;
  }
  throw new Error("Expected numeric value in formula");
}

function isNormalizedCoords(kpts: readonly KeypointLike[]): boolean {
  let maxAbs = 0;
  for (const p of kpts) {
    if (p && p.visibility > 0) {
      maxAbs = Math.max(maxAbs, Math.abs(p.x), Math.abs(p.y));
    }
  }
  return maxAbs > 0 && maxAbs <= 2.0;
}

function fnDot(u: EvalValue, v: EvalValue): number {
  const [ux, uy] = toPair(u);
  const [vx, vy] = toPair(v);
  return ux * vx + uy * vy;
}

function fnNorm(v: EvalValue): number {
  const [vx, vy] = toPair(v);
  return Math.hypot(vx, vy);
}

function fnClamp(val: EvalValue, lo: EvalValue, hi: EvalValue): number {
  return Math.max(toNum(lo), Math.min(toNum(hi), toNum(val)));
}

function fnRad2Deg(rad: EvalValue): number {
  return toNum(rad) * (180.0 / Math.PI);
}

function fnAngle3p(a: EvalValue, b: EvalValue, c: EvalValue): number {
  if (!(a instanceof Vec2) || !(b instanceof Vec2) || !(c instanceof Vec2)) {
    throw new Error("angle3p expects 3 Vec2 arguments");
  }
  const u = a.sub(b);
  const w = c.sub(b);
  const nu = Math.hypot(u.x, u.y);
  const nw = Math.hypot(w.x, w.y);
  if (nu < 1e-6 || nw < 1e-6) {
    throw new MissingKeypointError("Zero-length vector in angle3p");
  }
  const cosVal = Math.max(-1.0, Math.min(1.0, (u.x * w.x + u.y * w.y) / (nu * nw)));
  return Math.acos(cosVal) * (180.0 / Math.PI);
}

function fnLerpY(a: EvalValue, c: EvalValue, bx: EvalValue, normalized: boolean): number {
  if (!(a instanceof Vec2) || !(c instanceof Vec2)) {
    throw new Error("lerp_y expects Vec2 points");
  }
  const dx = c.x - a.x;
  const minDx = normalized ? 0.015 : 10.0;
  if (Math.abs(dx) < minDx) {
    return 0.5 * (a.y + c.y);
  }
  return a.y + ((c.y - a.y) / dx) * (toNum(bx) - a.x);
}

type TokenType =
  | "number"
  | "ident"
  | "op"
  | "lparen"
  | "rparen"
  | "lbracket"
  | "rbracket"
  | "comma"
  | "dot"
  | "question"
  | "colon"
  | "eof";

interface Token {
  type: TokenType;
  value: string;
}

const TWO_CHAR_OPS = new Set(["<=", ">=", "==", "!="]);
const ONE_CHAR_OPS = new Set(["+", "-", "*", "/", "<", ">"]);

function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const len = source.length;

  while (i < len) {
    const ch = source[i]!;
    if (ch === " " || ch === "\t" || ch === "\n" || ch === "\r") {
      i += 1;
      continue;
    }

    if (
      (ch >= "0" && ch <= "9") ||
      (ch === "." && i + 1 < len && source[i + 1]! >= "0" && source[i + 1]! <= "9")
    ) {
      let start = i;
      while (i < len && ((source[i]! >= "0" && source[i]! <= "9") || source[i] === ".")) {
        i += 1;
      }
      if (i < len && (source[i] === "e" || source[i] === "E")) {
        i += 1;
        if (i < len && (source[i] === "+" || source[i] === "-")) {
          i += 1;
        }
        while (i < len && source[i]! >= "0" && source[i]! <= "9") {
          i += 1;
        }
      }
      tokens.push({ type: "number", value: source.slice(start, i) });
      continue;
    }

    if ((ch >= "a" && ch <= "z") || (ch >= "A" && ch <= "Z") || ch === "_") {
      const start = i;
      while (
        i < len &&
        ((source[i]! >= "a" && source[i]! <= "z") ||
          (source[i]! >= "A" && source[i]! <= "Z") ||
          (source[i]! >= "0" && source[i]! <= "9") ||
          source[i] === "_")
      ) {
        i += 1;
      }
      tokens.push({ type: "ident", value: source.slice(start, i) });
      continue;
    }

    const two = source.slice(i, i + 2);
    if (TWO_CHAR_OPS.has(two)) {
      tokens.push({ type: "op", value: two });
      i += 2;
      continue;
    }

    if (ONE_CHAR_OPS.has(ch)) {
      tokens.push({ type: "op", value: ch });
      i += 1;
      continue;
    }

    switch (ch) {
      case "(":
        tokens.push({ type: "lparen", value: ch });
        break;
      case ")":
        tokens.push({ type: "rparen", value: ch });
        break;
      case "[":
        tokens.push({ type: "lbracket", value: ch });
        break;
      case "]":
        tokens.push({ type: "rbracket", value: ch });
        break;
      case ",":
        tokens.push({ type: "comma", value: ch });
        break;
      case ".":
        tokens.push({ type: "dot", value: ch });
        break;
      case "?":
        tokens.push({ type: "question", value: ch });
        break;
      case ":":
        tokens.push({ type: "colon", value: ch });
        break;
      default:
        throw new Error(`Unexpected character '${ch}' in formula`);
    }
    i += 1;
  }

  tokens.push({ type: "eof", value: "" });
  return tokens;
}

type FormulaNode =
  | { kind: "number"; value: number }
  | { kind: "ident"; name: string }
  | { kind: "array"; elements: FormulaNode[] }
  | { kind: "subscript"; target: FormulaNode; index: FormulaNode }
  | { kind: "attr"; target: FormulaNode; attr: string }
  | { kind: "unary"; op: "+" | "-"; operand: FormulaNode }
  | { kind: "binary"; op: "+" | "-" | "*" | "/"; left: FormulaNode; right: FormulaNode }
  | { kind: "compare"; left: FormulaNode; ops: string[]; comparators: FormulaNode[] }
  | { kind: "ternary"; test: FormulaNode; consequent: FormulaNode; alternate: FormulaNode }
  | { kind: "call"; callee: string; args: FormulaNode[] };

class FormulaParser {
  private pos = 0;
  private depth = 0;

  constructor(private readonly tokens: readonly Token[]) {}

  private peek(): Token {
    return this.tokens[this.pos] ?? { type: "eof", value: "" };
  }

  private consume(): Token {
    const tok = this.peek();
    this.pos += 1;
    return tok;
  }

  private expect(type: TokenType): Token {
    const tok = this.consume();
    if (tok.type !== type) {
      throw new Error(`Expected ${type}, got ${tok.type} ('${tok.value}')`);
    }
    return tok;
  }

  parse(): FormulaNode {
    const node = this.parseTernary();
    if (this.peek().type !== "eof") {
      throw new Error(`Unexpected trailing token '${this.peek().value}'`);
    }
    return node;
  }

  private parseTernary(): FormulaNode {
    this.depth += 1;
    if (this.depth > MAX_AST_DEPTH) {
      throw new Error(`Formula nesting exceeds maximum depth (${MAX_AST_DEPTH})`);
    }
    try {
      const test = this.parseComparison();
      if (this.peek().type === "question") {
        this.consume();
        const consequent = this.parseTernary();
        this.expect("colon");
        const alternate = this.parseTernary();
        return { alternate, consequent, kind: "ternary", test };
      }
      return test;
    } finally {
      this.depth -= 1;
    }
  }

  private parseComparison(): FormulaNode {
    const left = this.parseAdditive();
    const ops: string[] = [];
    const comparators: FormulaNode[] = [];
    while (
      this.peek().type === "op" &&
      (this.peek().value === "<" ||
        this.peek().value === "<=" ||
        this.peek().value === ">" ||
        this.peek().value === ">=" ||
        this.peek().value === "==" ||
        this.peek().value === "!=")
    ) {
      ops.push(this.consume().value);
      comparators.push(this.parseAdditive());
    }
    if (ops.length === 0) {
      return left;
    }
    return { comparators, kind: "compare", left, ops };
  }

  private parseAdditive(): FormulaNode {
    let left = this.parseMultiplicative();
    while (this.peek().type === "op" && (this.peek().value === "+" || this.peek().value === "-")) {
      const op = this.consume().value as "+" | "-";
      const right = this.parseMultiplicative();
      left = { kind: "binary", left, op, right };
    }
    return left;
  }

  private parseMultiplicative(): FormulaNode {
    let left = this.parseUnary();
    while (this.peek().type === "op" && (this.peek().value === "*" || this.peek().value === "/")) {
      const op = this.consume().value as "*" | "/";
      const right = this.parseUnary();
      left = { kind: "binary", left, op, right };
    }
    return left;
  }

  private parseUnary(): FormulaNode {
    if (this.peek().type === "op" && (this.peek().value === "+" || this.peek().value === "-")) {
      const op = this.consume().value as "+" | "-";
      return { kind: "unary", op, operand: this.parseUnary() };
    }
    return this.parsePostfix();
  }

  private parsePostfix(): FormulaNode {
    let node = this.parsePrimary();
    while (true) {
      if (this.peek().type === "lbracket") {
        this.consume();
        const index = this.parseTernary();
        this.expect("rbracket");
        node = { index, kind: "subscript", target: node };
        continue;
      }
      if (this.peek().type === "dot") {
        this.consume();
        const attr = this.expect("ident").value;
        node = { attr, kind: "attr", target: node };
        continue;
      }
      if (this.peek().type === "lparen" && node.kind === "ident") {
        this.consume();
        const args: FormulaNode[] = [];
        if (this.peek().type !== "rparen") {
          args.push(this.parseTernary());
          while (this.peek().type === "comma") {
            this.consume();
            args.push(this.parseTernary());
          }
        }
        this.expect("rparen");
        node = { args, callee: node.name, kind: "call" };
        continue;
      }
      break;
    }
    return node;
  }

  private parsePrimary(): FormulaNode {
    const tok = this.peek();
    if (tok.type === "number") {
      this.consume();
      const value = Number(tok.value);
      if (!Number.isFinite(value)) {
        throw new Error(`Invalid number literal: ${tok.value}`);
      }
      return { kind: "number", value };
    }
    if (tok.type === "ident") {
      this.consume();
      return { kind: "ident", name: tok.value };
    }
    if (tok.type === "lparen") {
      this.consume();
      const inner = this.parseTernary();
      this.expect("rparen");
      return inner;
    }
    if (tok.type === "lbracket") {
      this.consume();
      const elements: FormulaNode[] = [];
      if (this.peek().type !== "rbracket") {
        elements.push(this.parseTernary());
        while (this.peek().type === "comma") {
          this.consume();
          elements.push(this.parseTernary());
        }
      }
      this.expect("rbracket");
      return { elements, kind: "array" };
    }
    throw new Error(`Unexpected token ${tok.type} ('${tok.value}')`);
  }
}

interface EvalEnv {
  P: KeypointView;
  baseline_y: BaselineView;
  facing_dir: number;
  normalized: boolean;
}

const MAX_FORMULA_LENGTH = 1024;
const MAX_AST_DEPTH = 32;
const MAX_AST_CACHE_SIZE = 256;

const astCache = new Map<string, FormulaNode>();

function compileFormula(formula: string): FormulaNode {
  const trimmed = formula.trim();
  if (trimmed.length > MAX_FORMULA_LENGTH) {
    throw new Error(`Formula exceeds maximum length (${MAX_FORMULA_LENGTH})`);
  }
  const cached = astCache.get(trimmed);
  if (cached) {
    return cached;
  }
  const tokens = tokenize(trimmed);
  const tree = new FormulaParser(tokens).parse();
  if (astCache.size >= MAX_AST_CACHE_SIZE) {
    const oldestKey = astCache.keys().next().value;
    if (oldestKey !== undefined) {
      astCache.delete(oldestKey);
    }
  }
  astCache.set(trimmed, tree);
  return tree;
}

function evalNode(node: FormulaNode, env: EvalEnv, depth = 0): EvalValue {
  if (depth > MAX_AST_DEPTH) {
    throw new Error(`Formula AST exceeds maximum recursion depth (${MAX_AST_DEPTH})`);
  }
  const nextDepth = depth + 1;
  switch (node.kind) {
    case "number":
      return node.value;

    case "ident": {
      if (node.name === "P") return env.P;
      if (node.name === "baseline_y") return env.baseline_y;
      if (node.name === "facing_dir") return env.facing_dir;
      throw new Error(`Unknown identifier in formula: ${node.name}`);
    }

    case "array":
      return node.elements.map((el) => toNum(evalNode(el, env, nextDepth)));

    case "subscript": {
      const target = evalNode(node.target, env, nextDepth);
      const idx = Math.trunc(toNum(evalNode(node.index, env, nextDepth)));
      if (target instanceof KeypointView) {
        return target.get(idx);
      }
      if (target instanceof BaselineView) {
        return target.get(idx);
      }
      if (Array.isArray(target)) {
        const el = target[idx];
        if (el === undefined) {
          throw new Error(`Array index out of bounds: ${idx}`);
        }
        return el;
      }
      throw new Error("Subscript on unsupported target");
    }

    case "attr": {
      const target = evalNode(node.target, env, nextDepth);
      if (target instanceof Vec2 && (node.attr === "x" || node.attr === "y")) {
        return target[node.attr];
      }
      throw new Error(`Disallowed attribute access: ${node.attr}`);
    }

    case "unary": {
      const operand = evalNode(node.operand, env, nextDepth);
      if (node.op === "-") {
        if (operand instanceof Vec2) return operand.neg();
        return -toNum(operand);
      }
      if (operand instanceof Vec2) return operand;
      return +toNum(operand);
    }

    case "binary": {
      const left = evalNode(node.left, env, nextDepth);
      const right = evalNode(node.right, env, nextDepth);
      if (node.op === "+") {
        if (left instanceof Vec2 && right instanceof Vec2) return left.add(right);
        return toNum(left) + toNum(right);
      }
      if (node.op === "-") {
        if (left instanceof Vec2 && right instanceof Vec2) return left.sub(right);
        return toNum(left) - toNum(right);
      }
      if (node.op === "*") {
        return toNum(left) * toNum(right);
      }
      const denom = toNum(right);
      if (denom === 0) {
        throw new Error("Division by zero");
      }
      return toNum(left) / denom;
    }

    case "compare": {
      let left = toNum(evalNode(node.left, env, nextDepth));
      for (let i = 0; i < node.ops.length; i += 1) {
        const op = node.ops[i]!;
        const right = toNum(evalNode(node.comparators[i]!, env, nextDepth));
        if (op === "<" && !(left < right)) return false;
        if (op === "<=" && !(left <= right)) return false;
        if (op === ">" && !(left > right)) return false;
        if (op === ">=" && !(left >= right)) return false;
        if (op === "==" && !(left === right)) return false;
        if (op === "!=" && !(left !== right)) return false;
        left = right;
      }
      return true;
    }

    case "ternary": {
      const cond = evalNode(node.test, env, nextDepth);
      const truthy = typeof cond === "boolean" ? cond : Boolean(toNum(cond));
      return truthy
        ? evalNode(node.consequent, env, nextDepth)
        : evalNode(node.alternate, env, nextDepth);
    }

    case "call": {
      const args = node.args.map((a) => evalNode(a, env, nextDepth));
      switch (node.callee) {
        case "dot":
          return fnDot(args[0]!, args[1]!);
        case "norm":
          return fnNorm(args[0]!);
        case "acos":
          return Math.acos(toNum(args[0]!));
        case "asin":
          return Math.asin(toNum(args[0]!));
        case "atan2":
          return Math.atan2(toNum(args[0]!), toNum(args[1]!));
        case "rad2deg":
          return fnRad2Deg(args[0]!);
        case "clamp":
          return fnClamp(args[0]!, args[1]!, args[2]!);
        case "abs":
          return Math.abs(toNum(args[0]!));
        case "min":
          return Math.min(...args.map(toNum));
        case "max":
          return Math.max(...args.map(toNum));
        case "sqrt":
          return Math.sqrt(toNum(args[0]!));
        case "angle3p":
          return fnAngle3p(args[0]!, args[1]!, args[2]!);
        case "lerp_y":
          return fnLerpY(args[0]!, args[1]!, args[2]!, env.normalized);
        default:
          throw new Error(`Disallowed function in formula: ${node.callee}`);
      }
    }
  }
}

export function buildMirrorMap(compute: FormulaComputeConfig): Map<number, number> {
  const mapping = new Map<number, number>();
  const pairKeys: [keyof FormulaComputeConfig, keyof FormulaComputeConfig][] = [
    ["joints", "mirror_joints"],
    ["joints_a", "mirror_joints_a"],
    ["joints_b", "mirror_joints_b"],
    ["ref_joints", "ref_mirror_joints"],
  ];
  for (const [lk, rk] of pairKeys) {
    const lList = compute[lk];
    const rList = compute[rk];
    if (Array.isArray(lList) && Array.isArray(rList) && lList.length === rList.length) {
      for (let i = 0; i < lList.length; i += 1) {
        mapping.set(Math.trunc(Number(lList[i])), Math.trunc(Number(rList[i])));
      }
    }
  }
  if (typeof compute.joint === "number" && typeof compute.mirror_joint === "number") {
    mapping.set(Math.trunc(compute.joint), Math.trunc(compute.mirror_joint));
  }
  return mapping;
}

export function computeFacingDir(kpts: readonly KeypointLike[], confThres = 0.25): number {
  const normalized = isNormalizedCoords(kpts);
  const kneeHipMin = normalized ? 0.015 : 15.0;
  const noseShMin = normalized ? 0.01 : 10.0;

  const midX = (i1: number, i2: number): number | null => {
    const p1 = kpts[i1];
    const p2 = kpts[i2];
    const c1 = p1?.visibility ?? 0;
    const c2 = p2?.visibility ?? 0;
    if (p1 && p2 && c1 >= confThres && c2 >= confThres) {
      return 0.5 * (p1.x + p2.x);
    }
    if (p1 && c1 >= confThres) {
      return p1.x;
    }
    if (p2 && c2 >= confThres) {
      return p2.x;
    }
    return null;
  };

  const knX = midX(13, 14);
  const hpX = midX(11, 12);
  if (knX !== null && hpX !== null && Math.abs(knX - hpX) > kneeHipMin) {
    return knX > hpX ? 1.0 : -1.0;
  }

  const nose = kpts[0];
  const shX = midX(5, 6);
  if (nose && nose.visibility >= confThres && shX !== null && Math.abs(nose.x - shX) > noseShMin) {
    return nose.x > shX ? 1.0 : -1.0;
  }

  return 1.0;
}

const loggedEvalErrors = new Set<string>();

function runOnce(
  tree: FormulaNode,
  kpts: readonly KeypointLike[],
  confThres: number,
  context: FormulaContext,
  normalized: boolean,
  indexMap?: ReadonlyMap<number, number>,
  midpointMap?: ReadonlyMap<number, number>,
): { value: number | null; minConf: number } {
  const pView = new KeypointView(kpts, confThres, indexMap ?? new Map(), midpointMap ?? new Map());
  const env: EvalEnv = {
    P: pView,
    baseline_y: new BaselineView(context.baselinesY ?? {}),
    facing_dir: context.facingDir ?? 1.0,
    normalized,
  };
  try {
    const res = evalNode(tree, env);
    const num = toNum(res);
    if (!Number.isFinite(num)) {
      return { minConf: 0, value: null };
    }
    return { minConf: pView.minConf, value: num };
  } catch (err) {
    if (err instanceof MissingKeypointError) {
      return { minConf: 0, value: null };
    }
    const msg = err instanceof Error ? err.message : String(err);
    if (!loggedEvalErrors.has(msg)) {
      if (loggedEvalErrors.size >= 128) {
        loggedEvalErrors.clear();
      }
      loggedEvalErrors.add(msg);
      console.warn("[FormulaEngine] Formula evaluation error:", msg);
    }
    return { minConf: 0, value: null };
  }
}

const SINGLE_PASS_SIDE_MODES = new Set(["min", "max", "avg", "abs_diff", "bilateral"]);

export function evaluateFormula(
  kpts: readonly KeypointLike[],
  compute: FormulaComputeConfig | null | undefined,
  context: FormulaContext = {},
): number | null {
  if (!compute || typeof compute.formula !== "string" || !compute.formula.trim()) {
    return null;
  }

  const confThres = context.confThres ?? 0.25;
  const facingDir = context.facingDir ?? computeFacingDir(kpts, confThres);
  const ctx: FormulaContext = {
    baselinesY: context.baselinesY,
    confThres,
    facingDir,
  };
  const normalized = isNormalizedCoords(kpts);

  let tree: FormulaNode;
  try {
    tree = compileFormula(compute.formula);
  } catch (err) {
    console.warn("[FormulaEngine] Failed to compile formula:", compute.formula, err);
    return null;
  }

  const sideMode = compute.side_mode ?? "";
  const mirrorMap = buildMirrorMap(compute);

  const evalWithMaps = (extraMap?: Map<number, number>): number | null => {
    if (sideMode === "midpoint" && mirrorMap.size > 0) {
      const midMap = new Map(mirrorMap);
      if (
        extraMap &&
        Array.isArray(compute.fallback_mirror_joints) &&
        Array.isArray(compute.joints)
      ) {
        for (const [orig, fb] of extraMap.entries()) {
          const idxPos = compute.joints.indexOf(orig);
          const fbMirrorVal = idxPos >= 0 ? compute.fallback_mirror_joints[idxPos] : undefined;
          if (fbMirrorVal !== undefined && midMap.has(orig)) {
            midMap.set(fb, Math.trunc(Number(fbMirrorVal)));
          }
        }
      }
      return runOnce(tree, kpts, confThres, ctx, normalized, extraMap, midMap).value;
    }

    if (SINGLE_PASS_SIDE_MODES.has(sideMode) || mirrorMap.size === 0) {
      return runOnce(tree, kpts, confThres, ctx, normalized, extraMap).value;
    }

    // Default best_conf: evaluate left & right with the same formula and pick the clearer side
    const left = runOnce(tree, kpts, confThres, ctx, normalized, extraMap);
    const rightMap = new Map(mirrorMap);
    if (extraMap) {
      for (const [k, v] of extraMap.entries()) {
        rightMap.set(k, v);
      }
    }
    const right = runOnce(tree, kpts, confThres, ctx, normalized, rightMap);

    if (left.value !== null && (right.value === null || left.minConf >= right.minConf)) {
      return left.value;
    }
    return right.value;
  };

  const primaryVal = evalWithMaps();
  if (
    primaryVal === null &&
    Array.isArray(compute.fallback_joints) &&
    Array.isArray(compute.joints) &&
    compute.fallback_joints.length === compute.joints.length
  ) {
    const fbMap = new Map<number, number>();
    for (let i = 0; i < compute.joints.length; i += 1) {
      const a = Math.trunc(Number(compute.joints[i]));
      const b = Math.trunc(Number(compute.fallback_joints[i]));
      if (a !== b) {
        fbMap.set(a, b);
      }
    }
    return evalWithMaps(fbMap);
  }

  return primaryVal;
}
