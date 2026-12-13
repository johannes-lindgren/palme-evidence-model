import type { ChainResult, Operand, StepResult } from './types'

/**
 * A chain written as one expression, so it can be drawn as a formula instead of boxes. Built from an
 * evaluated chain, so every variable carries its value and the formula can be shown with the numbers
 * filled in. Runs of × and ÷ become one fraction: ((a × b) ÷ c) × d is a·b·d / c.
 */
export type Expr =
  | { kind: 'num'; value: number }
  /** An input, or another tree's result (or a named step's value). value is before any 1 − it; a ref also has the other tree's symbol, title and unit. */
  | { kind: 'var'; source: 'input' | 'ref'; id: string; value: number; symbol?: string; title?: unknown; unit?: string }
  | { kind: 'oneMinus'; x: Expr }
  /** Factors over factors; an empty numerator is 1, an empty denominator is none. */
  | { kind: 'frac'; num: Expr[]; den: Expr[] }
  /** Terms, each added or taken away; the first is always added. */
  | { kind: 'sum'; terms: { x: Expr; minus?: boolean }[] }
  | { kind: 'square'; x: Expr }
  | { kind: 'sqrt'; x: Expr }

/** A variable of a formula: an input, or another tree's result. */
export type Var = Extract<Expr, { kind: 'var' }>

const num = (value: number): Expr => ({ kind: 'num', value })

function leaf(o: Operand, r: StepResult<unknown>): Expr {
  if (typeof o === 'number') return num(o)
  if ('ref' in o) {
    const v: Expr = { kind: 'var', source: 'ref', id: o.ref, value: r.ref?.value ?? NaN, symbol: r.ref?.symbol, title: r.ref?.title, unit: r.ref?.unit }
    return o.oneMinus ? { kind: 'oneMinus', x: v } : v
  }
  // The step's operand is 1 − the input when oneMinus; the variable keeps the input itself.
  const used = r.operand ?? NaN
  const v: Expr = { kind: 'var', source: 'input', id: o.input, value: o.oneMinus ? 1 - used : used }
  return o.oneMinus ? { kind: 'oneMinus', x: v } : v
}

/** Factors of a product: a fraction's parts, or the expression itself. */
function asFrac(x: Expr): { num: Expr[]; den: Expr[] } {
  return x.kind === 'frac' ? x : { num: [x], den: [] }
}

function times(a: Expr, b: Expr): Expr {
  const x = asFrac(a)
  const y = asFrac(b)
  return { kind: 'frac', num: [...x.num, ...y.num], den: [...x.den, ...y.den] }
}

function divide(a: Expr, b: Expr): Expr {
  const x = asFrac(a)
  const y = asFrac(b)
  return { kind: 'frac', num: [...x.num, ...y.den], den: [...x.den, ...y.num] }
}

function plus(a: Expr, b: Expr, minus?: boolean): Expr {
  const terms = a.kind === 'sum' ? a.terms : [{ x: a }]
  // a − (b + c) stays a − (b + c): only a sum on the left is flattened.
  return { kind: 'sum', terms: [...terms, { x: b, minus }] }
}

/** A chain as one expression. A sum step becomes the sum of its branches' expressions. */
export function formulaOf<L>(r: ChainResult<L>): Expr {
  let e: Expr = num(NaN)
  for (const s of r.steps as StepResult<unknown>[]) {
    const step = s.step
    if (step.op === 'start') e = leaf(step.value, s)
    else if (step.op === 'sum') {
      const parts = (s.branches ?? []).map(formulaOf)
      e = parts.length === 1 ? parts[0] : { kind: 'sum', terms: parts.map((x) => ({ x })) }
    } else if (step.op === 'times') e = times(e, leaf(step.by, s))
    else if (step.op === 'divide') e = divide(e, leaf(step.by, s))
    else if (step.op === 'plus') e = plus(e, leaf(step.by, s))
    else if (step.op === 'minus') e = plus(e, leaf(step.by, s), true)
    else if (step.op === 'reciprocal') e = divide(num(1), e)
    else if (step.op === 'square') e = { kind: 'square', x: e }
    else e = { kind: 'sqrt', x: e }
  }
  return tidy(e)
}

/** Drops factors of 1 and turns a bare factor (x over nothing) back into x. */
function tidy(e: Expr): Expr {
  if (e.kind === 'frac') {
    const keep = (xs: Expr[]) => xs.map(tidy).filter((x) => !(x.kind === 'num' && x.value === 1))
    const n = keep(e.num)
    const d = keep(e.den)
    if (d.length === 0 && n.length === 1) return n[0]
    if (d.length === 0 && n.length === 0) return num(1)
    return { kind: 'frac', num: n, den: d }
  }
  if (e.kind === 'sum') return { kind: 'sum', terms: e.terms.map((t) => ({ ...t, x: tidy(t.x) })) }
  if (e.kind === 'oneMinus' || e.kind === 'square' || e.kind === 'sqrt') return { ...e, x: tidy(e.x) }
  return e
}

/** The variables of an expression, each once, in the order they first appear. */
export function variablesOf(e: Expr): Var[] {
  const out: Var[] = []
  const seen = new Set<string>()
  const walk = (x: Expr) => {
    if (x.kind === 'var') {
      const key = varKey(x)
      if (!seen.has(key)) {
        seen.add(key)
        out.push(x)
      }
    } else if (x.kind === 'frac') [...x.num, ...x.den].forEach(walk)
    else if (x.kind === 'sum') x.terms.forEach((t) => walk(t.x))
    else if (x.kind === 'oneMinus' || x.kind === 'square' || x.kind === 'sqrt') walk(x.x)
  }
  walk(e)
  return out
}

/** How to write the leaves: a variable as its symbol (or its value), a number as text. Both in LaTeX. */
export interface LatexLeaves {
  variable: (v: Var) => string
  /** Defaults to three significant figures. */
  number?: (x: number) => string
}

const defaultNumber = (x: number) => String(Number(x.toPrecision(3)))

/** Wraps in brackets. */
const paren = (s: string) => `\\left(${s}\\right)`

/** The expression in LaTeX, with as few brackets as it needs. */
export function toLatex(e: Expr, leaves: LatexLeaves): string {
  const { variable, number = defaultNumber } = leaves
  const go = (x: Expr): string => {
    switch (x.kind) {
      case 'num':
        return number(x.value)
      case 'var':
        return variable(x)
      case 'oneMinus':
        return `1 - ${factor(x.x)}`
      case 'sum':
        return x.terms.map((t, n) => (n === 0 ? go(t.x) : t.minus ? ` - ${factor(t.x)}` : ` + ${go(t.x)}`)).join('')
      case 'frac': {
        const top = x.num.length === 0 ? '1' : product(x.num)
        return x.den.length === 0 ? top : `\\frac{${top}}{${product(x.den)}}`
      }
      case 'square':
        return `${power(x.x)}^{2}`
      case 'sqrt':
        return `\\sqrt{${go(x.x)}}`
    }
  }
  /** A factor in a product, or what follows a minus: a sum or 1 − x needs brackets. */
  const factor = (x: Expr): string => (x.kind === 'sum' || x.kind === 'oneMinus' ? paren(go(x)) : go(x))
  /** Factors joined by a dot; a single factor needs no brackets, as the fraction bar groups it. */
  const product = (xs: Expr[]): string => (xs.length === 1 ? go(xs[0]) : xs.map((x) => factor(x)).join(' \\cdot '))
  /** The base of a power: anything but a single variable or number gets brackets. */
  const power = (x: Expr): string => (x.kind === 'var' || (x.kind === 'num' && x.value >= 0) ? go(x) : paren(go(x)))
  return go(e)
}

/** A key for a variable, unique across inputs and refs. */
export const varKey = (v: Var) => `${v.source}:${v.id}`

/**
 * A symbol for each variable, in LaTeX: the chain's own symbol for it, else the other tree's symbol,
 * else x₁, x₂, … in the order the variables appear.
 */
export function symbolsFor(vars: Var[], symbols: Record<string, string> = {}): Map<string, string> {
  const out = new Map<string, string>()
  let n = 0
  for (const v of vars) out.set(varKey(v), symbols[v.id] ?? v.symbol ?? `x_{${++n}}`)
  return out
}
