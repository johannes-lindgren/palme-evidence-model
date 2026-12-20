import { plainNumber } from '@repo/format'
import { OPERATORS } from './operators'
import { totalOf } from './evaluate'
import { map, ok, resultOf, type Result } from './result'
import type { ChainResult, Operand, OperandValue, StepResult, Vector } from './types'

/**
 * A chain written as one expression, so it can be drawn as a formula instead of boxes. Built from an
 * evaluated chain, so every variable carries its value and the formula can be shown with the numbers
 * filled in. Runs of × and ÷ become one fraction: ((a × b) ÷ c) × d is a·b·d / c.
 */
export type Expr =
  | { kind: 'num'; value: number }
  /**
   * An input, another tree's result (or a named step's value), or a vector. value is before any 1 − it, or why it has
   * none; missing where the variable only stands for something (a legend); a ref
   * also has the other tree's symbol, title and unit; a vector has itself (for its entries and sources).
   */
  | { kind: 'var'; source: 'input' | 'ref' | 'vector'; id: string; value?: Result; symbol?: string; title?: unknown; unit?: string; vector?: Vector<unknown> }
  /** A constant written its own way (√(π/2)). */
  | { kind: 'const'; value: number; tex: string }
  /** Inside an average: the entry it is at (aᵢ, or the key a). */
  | { kind: 'each'; of: Extract<Expr, { kind: 'var' }> }
  /** The average over a vector's entries of body (missing: the entry itself). */
  | { kind: 'avg'; of: Extract<Expr, { kind: 'var' }>; body?: Expr; n: number }
  /** The bell curve at x. */
  | { kind: 'normal'; x: Expr; centre: Expr; sd: Expr; density: boolean }
  | { kind: 'minmax'; fn: 'min' | 'max'; a: Expr; b: Expr }
  | { kind: 'oneMinus'; x: Expr }
  /** Factors over factors; an empty numerator is 1, an empty denominator is none. */
  | { kind: 'frac'; num: Expr[]; den: Expr[] }
  /** Terms, each added or taken away; the first is always added. */
  | { kind: 'sum'; terms: { x: Expr; minus?: boolean }[] }
  | { kind: 'square'; x: Expr }
  /** The mean of the Beta distribution of a share counted as x of n: Beta(x + 1, n − x + 1), whose mean is (x + 1) ÷ (n + 2). */
  | { kind: 'betaMean'; x: Expr; n: Expr; /** Its quantile at this probability, instead of its mean. */ quantile?: number }
  | { kind: 'sqrt'; x: Expr }
  /** x to the power of exp. */
  | { kind: 'pow'; x: Expr; exp: Expr }
  /** Values side by side: a vector, (a, b). */
  | { kind: 'tuple'; items: Expr[] }
  /** One entry picked out of a vector, xᵢ. */
  | { kind: 'pick'; of: Expr }
  /** A vector's 1-norm, the sum of its entries: ‖x‖₁. */
  | { kind: 'norm'; of: Expr }

/** A variable of a formula: an input, or another tree's result. */
export type Var = Extract<Expr, { kind: 'var' }>

const num = (value: number): Expr => ({ kind: 'num', value })

function leaf(o: Operand, r: OperandValue, each?: Expr, cut?: Cut): Expr {
  if (typeof o === 'number') return num(o)
  if ('constant' in o) return { kind: 'const', value: o.constant, tex: o.tex }
  if ('each' in o) return each ?? num(NaN)
  if ('ref' in o) {
    if (r.ref?.result) cut?.ref?.(o.ref, r.ref.result)
    const v: Expr = { kind: 'var', source: 'ref', id: o.ref, value: r.ref && resultOf(r.ref), symbol: r.ref?.symbol, title: r.ref?.title, unit: r.ref?.unit }
    return o.oneMinus ? { kind: 'oneMinus', x: v } : v
  }
  // The step's operand is 1 − the input when oneMinus; the variable keeps the input itself.
  const v: Expr = { kind: 'var', source: 'input', id: o.input, value: o.oneMinus ? map(r, (x) => 1 - x) : resultOf(r) }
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

/** A vector as a variable of a formula. */
const vectorVar = (v: Vector<unknown>): Var => ({ kind: 'var', source: 'vector', id: v.id, value: ok(v.entries.length), symbol: v.symbol, title: v.title, unit: v.unit, vector: v })

/**
 * Where an expression stops and names a value instead of writing it out: a calculation of its own (a branch, another
 * tree's result) or the value after a named step. Each hook returns the variable that stands for it, or nothing to
 * write it out here. ref: told of another calculation used by its id, so it can be resolved too.
 */
export interface Cut {
  chain?: (r: ChainResult<unknown>) => Var | undefined
  step?: (s: StepResult<unknown>, upTo: ChainResult<unknown>) => Var | undefined
  ref?: (id: string, r: ChainResult<unknown>) => void
}

/** A chain as one expression. A sum step becomes the sum of its branches' expressions. each: what { each: true } stands for, inside an average. */
export function formulaOf<L>(r: ChainResult<L>, each?: Expr, cut?: Cut): Expr {
  let e: Expr = num(NaN)
  const sub = (c: ChainResult<unknown>, each?: Expr): Expr => cut?.chain?.(c) ?? formulaOf(c, each, cut)
  const steps = r.steps as StepResult<unknown>[]
  steps.forEach((s, at) => {
    const step = s.step
    const used: OperandValue = { ...(s.operand ?? ok(NaN)), ref: s.ref }
    const leaf_ = (o: Operand, v: OperandValue) => leaf(o, v, each, cut)
    if (step.op === 'start') {
      if (s.ref?.result && !s.ref.oneMinus && !s.off) e = sub(s.ref.result, each)
      else e = leaf_(step.value, used)
    }
    else if (step.op === 'beta') {
      // (x + 1) ÷ (n + 2): the share counted, with one yes and one no added.
      const b = s.beta!
      // With where: the step's own symbols (x, n) and what each counts, so every drawing of it names them the same.
      const x: Expr = { kind: 'var', source: 'input', id: step.count, value: b.x, ...(step.where && { symbol: 'x', title: step.where.x }) }
      const n: Expr = { kind: 'var', source: 'input', id: totalOf(step.count), value: b.n, ...(step.where && { symbol: 'n', title: step.where.n }) }
      e = { kind: 'betaMean', x, n, quantile: step.quantile }
    }
    else if (step.op === 'sum') {
      const bs = s.branches ?? []
      e = OPERATORS.sum.expr(
        bs.map((b) => sub(b, each)),
        bs.map((b) => !!b.chain.negate),
      )
    } else if (step.op === 'product') {
      e = OPERATORS.product.expr((s.branches ?? []).map((b) => sub(b, each)))
    } else if (step.op === 'share') {
      e = OPERATORS.share.expr((s.branches ?? []).map((b) => sub(b, each)))
    } else if (step.op === 'average') {
      const of = vectorVar(step.over)
      e = { kind: 'avg', of, body: s.inner && formulaOf(s.inner, { kind: 'each', of }, cut), n: step.over.entries.length }
    } else if (step.op === 'normal') {
      const p = s.parts!
      e = { kind: 'normal', x: e, centre: leaf_(step.centre, p.centre), sd: leaf_(step.sd, p.sd), density: step.form === 'density' }
    } else if (step.op === 'min' || step.op === 'max') e = { kind: 'minmax', fn: step.op, a: e, b: leaf_(step.by, used) }
    else if (step.op === 'times') e = times(e, leaf_(step.by, used))
    else if (step.op === 'divide') e = divide(e, leaf_(step.by, used))
    else if (step.op === 'plus') e = plus(e, leaf_(step.by, used))
    else if (step.op === 'minus') e = plus(e, leaf_(step.by, used), true)
    else if (step.op === 'reciprocal') e = divide(num(1), e)
    else if (step.op === 'square') e = { kind: 'square', x: e }
    else if (step.op === 'sqrt') e = { kind: 'sqrt', x: e }
    else if (step.op === 'power') e = { kind: 'pow', x: e, exp: leaf_(step.by, used) }
    // ifUnknown: the formula is the one it falls back from.
    // A named step's value, used by what follows: its name, not its working.
    if (cut?.step && at < steps.length - 1) {
      const upTo: ChainResult<unknown> = { chain: { ...r.chain, steps: r.chain.steps.slice(0, at + 1) }, steps: steps.slice(0, at + 1), ...resultOf(s), unit: s.unit }
      const v = cut.step(s, upTo)
      if (v) e = v
    }
  })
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
  if (e.kind === 'avg') return { ...e, body: e.body && tidy(e.body) }
  if (e.kind === 'normal') return { ...e, x: tidy(e.x), centre: tidy(e.centre), sd: tidy(e.sd) }
  if (e.kind === 'minmax') return { ...e, a: tidy(e.a), b: tidy(e.b) }
  if (e.kind === 'pow') return { ...e, x: tidy(e.x), exp: tidy(e.exp) }
  if (e.kind === 'tuple') return { ...e, items: e.items.map(tidy) }
  if (e.kind === 'pick' || e.kind === 'norm') return { ...e, of: tidy(e.of) }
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
    else if (x.kind === 'avg') {
      walk(x.of)
      if (x.body) walk(x.body)
    } else if (x.kind === 'normal') [x.x, x.centre, x.sd].forEach(walk)
    else if (x.kind === 'minmax') [x.a, x.b].forEach(walk)
    else if (x.kind === 'pow') [x.x, x.exp].forEach(walk)
    else if (x.kind === 'betaMean') [x.x, x.n].forEach(walk)
    else if (x.kind === 'tuple') x.items.forEach(walk)
    else if (x.kind === 'pick' || x.kind === 'norm') walk(x.of)
  }
  walk(e)
  return out
}

/** How to write the leaves: a variable as its symbol (or its value), a number as text. Both in LaTeX. */
export interface LatexLeaves {
  variable: (v: Var) => string
  /** Defaults to three significant figures. */
  number?: (x: number) => string
  /** Also write what a mean comes to: E[Beta(x + 1, n − x + 1)] = (x + 1) ÷ (n + 2). Off on a chip, where room is short. */
  closedForm?: boolean
  /** A division on one line, a · b ÷ c, not as a stacked fraction: on a chip, where room is short. */
  inline?: boolean
}

const defaultNumber = plainNumber

/** Wraps in brackets. */
const paren = (s: string) => `\\left(${s}\\right)`

/** The expression in LaTeX, with as few brackets as it needs. */
export function toLatex(e: Expr, leaves: LatexLeaves): string {
  const { variable, number = defaultNumber, closedForm, inline } = leaves
  const go = (x: Expr): string => {
    switch (x.kind) {
      case 'num':
        return number(x.value)
      case 'var':
        return variable(x)
      case 'oneMinus':
        return `1 - ${factor(x.x)}`
      case 'sum':
        return x.terms.map((t, n) => (n === 0 ? go(t.x) : t.minus ? ` - ${factor(t.x)}` : ` + ${negative(t.x) ? paren(go(t.x)) : go(t.x)}`)).join('')
      case 'frac': {
        const top = x.num.length === 0 ? '1' : product(x.num)
        if (x.den.length === 0) return top
        // On one line the bar no longer groups: a single factor on top or below is bracketed as any factor is, and
        // several below are bracketed together.
        if (inline) return `${x.num.length === 1 ? factor(x.num[0]) : top} \\div ${x.den.length === 1 ? factor(x.den[0]) : paren(product(x.den))}`
        return `\\frac{${top}}{${product(x.den)}}`
      }
      case 'square':
        return `${power(x.x)}^{2}`
      case 'sqrt':
        return `\\sqrt{${go(x.x)}}`
      case 'pow':
        return `${power(x.x)}^{${go(x.exp)}}`
      case 'betaMean': {
        const one: Expr = num(1)
        const a = go({ kind: 'sum', terms: [{ x: x.x }, { x: one }] })
        const b = go({ kind: 'sum', terms: [{ x: x.n }, { x: x.x, minus: true }, { x: one }] })
        const beta = `\\mathrm{Beta}\\left(${a},\\ ${b}\\right)`
        if (x.quantile !== undefined) return `Q_{${x.quantile}}\\left[${beta}\\right]`
        const mean = `\\mathbb{E}\\left[${beta}\\right]`
        return closedForm ? `${mean} = ${go({ kind: 'frac', num: [{ kind: 'sum', terms: [{ x: x.x }, { x: one }] }], den: [{ kind: 'sum', terms: [{ x: x.n }, { x: num(2) }] }] })}` : mean
      }
      case 'const':
        return x.tex
      case 'each': {
        // The key (a) when the vector has keys, else its i-th value (wᵢ).
        const key = (x.of.vector as Vector<unknown> | undefined)?.key
        return key ? (key.symbol ?? 'a') : `${variable(x.of)}_{i}`
      }
      case 'avg': {
        const v = variable(x.of)
        const key = (x.of.vector as Vector<unknown> | undefined)?.key
        if (key) {
          const a = key.symbol ?? 'a'
          const w = `${v}_{${a}}`
          return `\\frac{\\sum_{${a}} ${w} \\cdot ${factor(x.body ?? { kind: 'each', of: x.of })}}{\\sum_{${a}} ${w}}`
        }
        return `\\frac{1}{${x.n}} \\sum_{i=1}^{${x.n}} ${factor(x.body ?? { kind: 'each', of: x.of })}`
      }
      case 'normal': {
        const z = `\\left(\\frac{${go({ kind: 'sum', terms: [{ x: x.x }, { x: x.centre, minus: true }] })}}{${go(x.sd)}}\\right)^{2}`
        const curve = `e^{-\\frac{1}{2}${z}}`
        return x.density ? `\\frac{1}{${factor(x.sd)}\\sqrt{2\\pi}} ${curve}` : curve
      }
      case 'minmax':
        return `\\${x.fn}\\left(${go(x.a)},\\ ${go(x.b)}\\right)`
      case 'tuple':
        return paren(x.items.map(go).join(',\\ '))
      case 'norm':
        return `\\lVert ${go(x.of)} \\rVert_1`
      case 'pick':
        return `{${power(x.of)}}_{i}`
    }
  }
  /** A negative number: needs brackets after a sign or a dot (a + (−2), a · (−2)). */
  const negative = (x: Expr) => x.kind === 'num' && x.value < 0
  /** A factor in a product, or what follows a minus: a sum, 1 − x or a negative number needs brackets; so does a division written on one line. */
  const factor = (x: Expr): string => (x.kind === 'sum' || x.kind === 'oneMinus' || negative(x) || (inline && x.kind === 'frac' && x.den.length > 0) ? paren(go(x)) : go(x))
  /** Factors joined by a dot; a single factor needs no brackets, as the fraction bar groups it. */
  const product = (xs: Expr[]): string => (xs.length === 1 ? go(xs[0]) : xs.map((x) => factor(x)).join(' \\cdot '))
  /** The base of a power: anything but a single variable, number or min/max gets brackets. */
  const power = (x: Expr): string => (x.kind === 'var' || x.kind === 'minmax' || (x.kind === 'num' && x.value >= 0) ? go(x) : paren(go(x)))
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

/**
 * An operation's short name, for its chip: the operator alone, without its inputs. The rule for every operator:
 * the chip gives the short name, the formula view the operator applied to its inputs, and only the operators
 * dialog its identity (what it equals).
 *
 * A division is the one operator whose inputs are not alike: which is divided by which has to be said, and the
 * chip says it with as little as it can. Two inputs, the first (left) over the second (right), is the ratio
 * operator (OPERATORS.ratio): its sign alone, ÷. One input over a number, or a number over it: the number and the
 * sign alone, ÷ 36 or 1 ÷ (the input is what comes in on the arrow). Anything else is not a standard operator: its
 * chip is a plain f, as for any formula of its own, and never names its inputs by letters (no a · b ÷ c).
 */
export function chipLatex(e: Expr, number?: (x: number) => string): string | undefined {
  if (e.kind === 'betaMean') return '\\mathbb{E}\\left[\\mathrm{Beta}\\right]'
  // The bell curve (normal distribution) at the value coming in.
  if (e.kind === 'normal') return '\\mathcal{N}'
  // One input times numbers: the sign and the numbers (× √(π/2)).
  if (e.kind === 'frac' && e.den.length === 0) {
    const vars = e.num.filter((x) => x.kind === 'var')
    const rest = e.num.filter((x) => x.kind === 'num' || x.kind === 'const')
    if (vars.length !== 1 || rest.length === 0 || vars.length + rest.length !== e.num.length) return undefined
    return `\\times ${rest.map((x) => toLatex(x, { variable: () => 'x', number, inline: true })).join(' \\cdot ')}`
  }
  if (e.kind === 'frac' && e.den.length > 0) {
    const places = variablesOf(e).map(varKey)
    const [top, below] = [e.num[0], e.den[0]]
    // (A box over itself, as the reference compared with itself, is the same: its two arrows are the one box twice.)
    if (e.num.length === 1 && e.den.length === 1 && top.kind === 'var' && below.kind === 'var' && varKey(top) === places[0]) return OPERATORS.ratio.sign
    // One input and a number: the number and the sign, on the side where the number is.
    if (places.length === 1 && e.num.length <= 1 && e.den.length === 1) {
      const num = (x: Expr) => toLatex(x, { variable: () => 'x', number, inline: true })
      // 1 over the input (a reciprocal has nothing on top).
      if (below.kind === 'var' && (!top || top.kind !== 'var')) return `${top ? num(top) : '1'} \\div`
      if (top?.kind === 'var' && below.kind !== 'var') return `\\div ${num(below)}`
    }
    // Anything else is not a standard operator: a plain f, never its inputs named by letters (a · b ÷ c). Its formula
    // says what it does.
    return 'f'
  }
  return undefined
}

/** The counted share in symbols, as every drawing of it writes it: E[Beta(x + 1, n − x + 1)] = (x + 1) ÷ (n + 2). For the legend. */
export const countedShareLatex = (): string => {
  const v = (symbol: string): Expr => ({ kind: 'var', source: 'input', id: symbol, symbol })
  return toLatex({ kind: 'betaMean', x: v('x'), n: v('n') }, { variable: (x) => x.symbol!, closedForm: true })
}

/** The value of a constant expression (numbers, constants, sums, fractions, roots). */
function constValue(e: Expr): number {
  switch (e.kind) {
    case 'num':
    case 'const':
      return e.value
    case 'oneMinus':
      return 1 - constValue(e.x)
    case 'sum':
      return e.terms.reduce((s, t) => (t.minus ? s - constValue(t.x) : s + constValue(t.x)), 0)
    case 'frac':
      return e.num.reduce((p, x) => p * constValue(x), 1) / e.den.reduce((p, x) => p * constValue(x), 1)
    case 'square':
      return constValue(e.x) ** 2
    case 'sqrt':
      return Math.sqrt(constValue(e.x))
    case 'pow':
      return constValue(e.x) ** constValue(e.exp)
    default:
      throw new Error(`not a constant: ${e.kind}`)
  }
}

/**
 * A constant operand (√(π/2), 1 − 1/7) from its expression: its value and its LaTeX both from the AST, so the
 * two cannot disagree. Bracketed when it is a sum, so it reads right as a factor.
 */
export function constantOf(e: Expr): { constant: number; tex: string } {
  const tex = toLatex(e, { variable: () => '?' })
  return { constant: constValue(e), tex: e.kind === 'sum' || e.kind === 'oneMinus' ? `\\left(${tex}\\right)` : tex }
}
