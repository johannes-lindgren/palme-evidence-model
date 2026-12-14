import type { Expr } from './formula'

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
  /** Its value from its inputs' values. A sum's inputs come signed (a branch taken away, negative). */
  apply: (xs: number[]) => number
  /** Its formula over its inputs' formulas; `minus` marks a sum's inputs taken away. */
  expr: (xs: Expr[], minus?: boolean[]) => Expr
  /** Its sign on the chip and in the legend, as LaTeX. */
  sign: string
}

export const OPERATORS: Record<Combine, Operator> = {
  sum: {
    takes: (n) => n >= 1,
    apply: (xs) => xs.reduce((a, x) => a + x, 0),
    expr: (xs, minus) => (xs.length === 1 && !minus?.[0] ? xs[0] : { kind: 'sum', terms: xs.map((x, n) => ({ x, minus: minus?.[n] })) }),
    sign: '\\Sigma',
  },
  product: {
    takes: (n) => n >= 1,
    apply: (xs) => xs.reduce((a, x) => a * x, 1),
    expr: (xs) => (xs.length === 1 ? xs[0] : { kind: 'frac', num: xs, den: [] }),
    sign: '\\Pi',
  },
  ratio: {
    takes: (n) => n === 2,
    apply: (xs) => xs[0] / xs[1],
    expr: (xs) => ({ kind: 'frac', num: [xs[0]], den: [xs[1]] }),
    sign: 'a \\div b',
  },
  share: {
    takes: (n) => n >= 2,
    apply: (xs) => {
      const all = xs.reduce((a, x) => a + x, 0)
      return xs[0] === 0 ? 0 : xs[0] / all
    },
    expr: (xs) => ({ kind: 'frac', num: [xs[0]], den: [{ kind: 'sum', terms: xs.map((x) => ({ x })) }] }),
    sign: 'x / \\lVert x \\rVert_1',
  },
}

export const COMBINE_OPS = Object.keys(OPERATORS) as Combine[]
