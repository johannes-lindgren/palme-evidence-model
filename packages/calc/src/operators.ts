import type { Expr } from './formula'
import { all, divide, map, ok, type Result } from './result'

/**
 * The operators that combine several inputs at once, each defined once: how many inputs it takes, how it works
 * them out, how its formula is written, and its sign on the chip. Chains (a step's branches) and graphs (a node's
 * inputs) both use these, so a chip always names the operation that is worked out, and the formula is the same
 * wherever it is drawn.
 *
 * - sum: Σ of the inputs (in a chain, a branch can be taken away).
 * - product: Π of the inputs.
 * - ratio: the first input divided by the second (exactly two).
 * - share: the first input's part of them all, x₁ / ‖x‖₁, where ‖x‖₁ is their sum (normalising; Bayes' rule).
 */
export type Combine = 'sum' | 'product' | 'ratio' | 'share'

export interface Operator {
  /** Whether it can take this many inputs. */
  takes: (n: number) => boolean
  /** Its value from its inputs' values, or why there is none. A sum's inputs come signed (a branch taken away, negative). */
  apply: (xs: number[]) => Result
  /** Its formula over its inputs' formulas; `minus` marks a sum's inputs taken away. */
  expr: (xs: Expr[], minus?: boolean[]) => Expr
  /** Its sign on the chip and in the legend, as LaTeX. */
  sign: string
  /**
   * The input that leaves the others as they are (the identity element) at a place: what an input switched off
   * becomes. None where there is no such input; then nothing that goes in there can be switched off.
   */
  identity: (place: number) => number | undefined
}

const total = (xs: number[]) => xs.reduce((a, x) => a + x, 0)

/** Normalising by its name; its formula says how, x / ‖x‖₁. */
const NORMALIZE = '\\mathrm{normalize}'

export const OPERATORS: Record<Combine, Operator> = {
  sum: {
    takes: (n) => n >= 1,
    apply: (xs) => ok(total(xs)),
    expr: (xs, minus) => (xs.length === 1 && !minus?.[0] ? xs[0] : { kind: 'sum', terms: xs.map((x, n) => ({ x, minus: minus?.[n] })) }),
    sign: '\\Sigma',
    identity: () => 0,
  },
  product: {
    takes: (n) => n >= 1,
    apply: (xs) => ok(xs.reduce((a, x) => a * x, 1)),
    expr: (xs) => (xs.length === 1 ? xs[0] : { kind: 'frac', num: xs, den: [] }),
    sign: '\\Pi',
    identity: () => 1,
  },
  ratio: {
    takes: (n) => n === 2,
    apply: (xs) => divide(xs[0], xs[1]),
    expr: (xs) => ({ kind: 'frac', num: [xs[0]], den: [xs[1]] }),
    // The sign alone: the input on the left over the one on the right, as they are drawn.
    sign: '\\div',
    // Dividing by 1 leaves the first as it is; nothing leaves the second as it is.
    identity: (place) => (place === 1 ? 1 : undefined),
  },
  share: {
    takes: (n) => n >= 2,
    apply: (xs) => divide(xs[0], total(xs)),
    expr: (xs) => ({ kind: 'frac', num: [xs[0]], den: [{ kind: 'sum', terms: xs.map((x) => ({ x })) }] }),
    sign: NORMALIZE,
    // The first's part of them all changes with any of them: no input leaves it as it is.
    identity: () => undefined,
  },
}

export const COMBINE_OPS = Object.keys(OPERATORS) as Combine[]

/**
 * The operators on a vector: a list of numbers, one entry per case, each named by its case. A graph uses them for
 * Bayes' rule over every case at once: the weights side by side, normalised, then one case picked out.
 *
 * - vector: its inputs side by side; an input that is a vector puts its entries in place. Its value is their sum.
 * - normalise: each entry's part of them all, x / ‖x‖₁, where ‖x‖₁ is their sum. Its value is that sum, 1.
 * - select: the entries a node names (its `pick`) out of one vector, added up.
 */
export type VectorOp = 'vector' | 'normalise' | 'select'

export interface VectorOperator {
  takes: (n: number) => boolean
  /** Its entries from its inputs' (each a number or a vector), and the names picked (select only). */
  apply: (xs: Entry[][], pick?: string[]) => Result<Entry[]>
  /** Its formula over its inputs' formulas. */
  expr: (xs: Expr[]) => Expr
  sign: string
  /** As for Operator: none of them has an input that leaves the result as it is. */
  identity: (place: number) => number | undefined
}

/** One entry of a vector: a case's name and its number. */
export interface Entry {
  key: string
  value: number
}

const tuple = (xs: Expr[]): Expr => (xs.length === 1 ? xs[0] : { kind: 'tuple', items: xs })

export const VECTOR_OPERATORS: Record<VectorOp, VectorOperator> = {
  vector: {
    takes: (n) => n >= 1,
    apply: (xs) => ok(xs.flat()),
    expr: tuple,
    sign: '\\left( \\cdot \\right)',
    identity: () => undefined,
  },
  normalise: {
    takes: (n) => n >= 1,
    apply: (xs) => {
      const entries = xs.flat()
      const sum = total(entries.map((x) => x.value))
      return map(all(entries.map((x) => divide(x.value, sum))), (parts) => entries.map((x, n) => ({ key: x.key, value: parts[n] })))
    },
    expr: (xs) => ({ kind: 'frac', num: [tuple(xs)], den: [{ kind: 'norm', of: tuple(xs) }] }),
    sign: NORMALIZE,
    identity: () => undefined,
  },
  select: {
    takes: (n) => n === 1,
    apply: (xs, pick) => {
      const wanted = new Set(pick)
      const found = xs[0].filter((x) => wanted.has(x.key))
      if (found.length !== wanted.size) throw new Error(`select: ${[...wanted].filter((k) => !found.some((x) => x.key === k)).join(', ')} not in the vector`)
      return ok(found)
    },
    expr: (xs) => ({ kind: 'pick', of: xs[0] }),
    sign: 'x_i',
    identity: () => undefined,
  },
}

export const isVectorOp = (op: string): op is VectorOp => op in VECTOR_OPERATORS

export const VECTOR_OPS = Object.keys(VECTOR_OPERATORS) as VectorOp[]

/**
 * A chain's steps that work the running value with one more number (the step's operand): the operand that leaves
 * the running value as it is (the identity element). An operand switched off becomes this, so the step changes nothing.
 */
export const STEP_IDENTITY = { times: 1, divide: 1, plus: 0, minus: 0, min: Infinity, max: -Infinity, power: 1 } as const
export type OperandOp = keyof typeof STEP_IDENTITY
