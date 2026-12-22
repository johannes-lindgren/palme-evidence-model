/**
 * A calculation tree: a chain of steps, each one operation on a running value, so it can be drawn
 * as boxes joined by arrows, each arrow carrying the value so far. A step can start from the sum of
 * branches (each its own chain) or from another tree's result, so trees can build on each other.
 *
 * L is the label type (plain strings, or a translated text); this package never reads it.
 */

import type { Result } from './result'

/** What a value counts: people, guns, .357s, a probability, … The renderer decides how to write it. */
export type Unit = string

/**
 * A number in a step: fixed, read from an input, or another tree's result (or a named step's value); either of
 * the last two optionally as 1 − it. Also a constant with how to write it (√(π/2), not 1.2533), and, inside an
 * average's chain, the entry it is at ({ each: true }).
 */
export type Operand =
  | number
  | { input: string; oneMinus?: boolean }
  | { ref: string; oneMinus?: boolean }
  | { constant: number; tex: string }
  | { each: true }

/** One entry of a vector: its value, and optionally a key (an age), a label (a witness's name) and its own source. */
export interface VectorEntry<L> {
  value: number
  /**
   * The parameter that holds this entry's value, so it can be changed like any other number: the calculation reads
   * the parameter, and `value` is only what it is when nothing is read (a drawing with no values).
   */
  input?: string
  key?: number
  label?: L
  /** A source id or URL for this entry alone. */
  source?: string
}

/**
 * A list of numbers given as data, with where it comes from: what each witness said, or the men in
 * Stockholm by age. With a key, each value is a weight: how many have that key (5,205 men aged 38).
 */
export interface Vector<L> {
  id: string
  title: L
  /** A line under the title. */
  description?: L
  /** What a value counts (years, men). */
  unit: Unit
  entries: VectorEntry<L>[]
  /** A source id or URL for the whole list. */
  source?: string
  /** Its symbol in formulas, in LaTeX (n, w). */
  symbol?: string
  /** What the keys are, when the values are weights: e.g. age, with its symbol (a). */
  key?: { title: L; unit: Unit; symbol?: string }
}

/** A line of text in a box, optionally with a bold label and a link (e.g. to a piece of evidence). */
export interface Line<L> {
  label?: L
  text: L
  link?: string
}

interface StepBase<L> {
  /** Names the value after this step, so another tree can use it through { ref: id } like a tree result. */
  id?: string
  /**
   * The step is this piece of evidence: it can be switched off, as in a suspect's tree. Switched off (values[offKey(id)]
   * is 1) it counts as nothing: a starting step is 1, an operation leaves the value as it came in.
   */
  evidence?: string
  /**
   * Pieces of evidence counted inside this step's number, by id, without being a factor of their own (the pool of
   * possible killers in a starting probability, a suspect having no gun of his own in the weapon type). It only says
   * where they enter the calculation: nothing is switched by it, and this package never reads it.
   */
  countedHere?: string[]
  title: L
  line?: L
  lines?: Line<L>[]
  /** Inputs to show in the box besides the one the step reads. */
  show?: string[]
}

export type Step<L> =
  /** Start from a number. */
  | (StepBase<L> & { op: 'start'; value: Operand; unit: Unit })
  /** Start from the sum of branches. */
  | (StepBase<L> & { op: 'sum'; branches: Chain<L>[]; unit?: Unit })
  /** Start from the product of branches (Π): each branch a factor. */
  | (StepBase<L> & { op: 'product'; branches: Chain<L>[]; unit?: Unit })
  /** Start from the first branch's share of all of them: n ÷ (n + m + …). */
  | (StepBase<L> & { op: 'share'; branches: Chain<L>[]; unit?: Unit })
  /**
   * Start from an average over a vector: of its values, or of a chain run once per entry (its { each: true } is
   * the entry: the key when the vector has keys, else the value). With keys, entries count by their values (weights).
   */
  | (StepBase<L> & { op: 'average'; over: Vector<L>; of?: Chain<L>; unit: Unit })
  /** power: the running value to the power of the operand, e.g. a yearly chance over n years, (1 − h)ⁿ. */
  | (StepBase<L> & { op: 'times' | 'divide' | 'plus' | 'minus' | 'min' | 'max' | 'power'; by: Operand; unit?: Unit })
  /**
   * The bell curve (normal distribution) at the running value. 'fit' is 1 at the centre, lower further out
   * (exp(−½z²)); 'density' is the probability density.
   */
  | (StepBase<L> & { op: 'normal'; centre: Operand; sd: Operand; form?: 'fit' | 'density'; unit?: Unit })
  /** 1 ÷ the running value, e.g. one person out of a count. */
  /**
   * Start from a share known by counting: x of n (the input count is x; n is the input totalOf(count)).
   * The share is Beta(x + 1, n − x + 1); its mean, (x + 1) ÷ (n + 2), is the probability that one more is a yes.
   */
  | (StepBase<L> & {
      op: 'beta'
      count: string
      unit?: Unit
      /** What x and n stand for, listed under the formula (x + 1) ÷ (n + 2). */
      where?: { x: L; n: L }
      /** The share's quantile at this probability (e.g. 0.05: as low as it plausibly is), instead of its mean. */
      quantile?: number
    })
  | (StepBase<L> & { op: 'reciprocal'; unit: Unit })
  /** The running value squared, or its square root (e.g. from an SD to a variance and back). */
  | (StepBase<L> & { op: 'square'; unit?: Unit })
  | (StepBase<L> & { op: 'sqrt'; unit?: Unit })
  /**
   * Until it can be worked out, a fixed value: when the running value cannot be worked out (a parameter with no value
   * yet, or a division by 0: one out of none), or any of the listed inputs has no value yet, the value becomes `value`
   * (e.g. 1: the evidence counts as nothing until then). Any other error goes through.
   */
  | (StepBase<L> & { op: 'ifUnknown'; inputs: string[]; value: number; unit?: Unit })

export interface Chain<L> {
  /** Names the chain, e.g. for a view's list of boxes that start folded. A tree's id; a reused step's id. */
  id?: string
  title?: L
  /** A line under the title. */
  description?: L
  steps: Step<L>[]
  /** Symbols for the formula, in LaTeX, by input id, ref id or vector id (e.g. { share_men: 'p_{m}' }). Others get x₁, x₂, … */
  symbols?: Record<string, string>
  /** As a branch of a sum: taken away rather than added. */
  negate?: boolean
}

export interface CalcTree<L> extends Chain<L> {
  /** The title while some evidence in it is switched off (it then says something else, e.g. counting every gun as equal). */
  titleOff?: L
  id: string
  title: L
  description?: L
  /** The tree's own symbol in LaTeX, for the left of its formula and wherever another formula uses it. */
  symbol?: string
}

/** The value another calculation gives (before any 1 − it), or why it has none, with its title, unit and symbol. */
export type RefValue = {
  title?: unknown
  unit: Unit
  oneMinus?: boolean
  symbol?: string
  /** The calculation the value comes from, worked out: drawn where it is used exactly as if it were written there. */
  result?: ChainResult<unknown>
} & Result

/** A step worked out: the running value after it, or why there is none. */
export type StepResult<L> = {
  step: Step<L>
  unit: Unit
  /** The number the step used (its operand), when it has one. */
  operand?: Result
  /** When the operand is another tree's result: that tree's title and its value (before any 1 − it). */
  ref?: RefValue
  /** Inputs the step reads or shows. */
  inputs: string[]
  branches?: ChainResult<L>[]
  /** A bell curve's centre and SD, as used. */
  parts?: { centre: OperandValue; sd: OperandValue }
  /** A Beta step's two counts, x of n: the share is Beta(x + 1, n − x + 1). */
  beta?: { x: Result; n: Result }
  /** An average's chain, run at the first entry (for how to write it; its value is not used). */
  inner?: ChainResult<L>
  /** The step's evidence is switched off: it counted as nothing. */
  off?: boolean
} & Result

/** A number a step used, and when it is another tree's result (or a named step's value), which. */
export type OperandValue = { ref?: RefValue } & Result

/** A chain worked out: its value, or why it has none, and every step of it. */
export type ChainResult<L> = {
  chain: Chain<L>
  steps: StepResult<L>[]
  unit: Unit
  /** A branch switched off: it counted as the identity of the sum or product it goes into (`value`), not as itself. */
  off?: boolean
} & Result

export type TreeResult<L> = ChainResult<L> & { tree: CalcTree<L> }

/** Another tree's result, looked up by id. */
export type RefLookup = (id: string) => RefValue
