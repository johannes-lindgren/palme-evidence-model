/**
 * A calculation tree: a chain of steps, each one operation on a running value, so it can be drawn
 * as boxes joined by arrows, each arrow carrying the value so far. A step can start from the sum of
 * branches (each its own chain) or from another tree's result, so trees can build on each other.
 *
 * L is the label type (plain strings, or a translated text); this package never reads it.
 */

/** What a value counts: people, guns, .357s, a probability, … The renderer decides how to write it. */
export type Unit = string

/** A number in a step: fixed, read from an input, or another tree's result (or a named step's value); either of the last two optionally as 1 − it. */
export type Operand = number | { input: string; oneMinus?: boolean } | { ref: string; oneMinus?: boolean }

/** A line of text in a box, optionally with a bold label and a link (e.g. to a piece of evidence). */
export interface Line<L> {
  label?: L
  text: L
  link?: string
}

interface StepBase<L> {
  /** Names the value after this step, so another tree can use it through { ref: id } like a tree result. */
  id?: string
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
  | (StepBase<L> & { op: 'times' | 'divide' | 'plus' | 'minus'; by: Operand; unit?: Unit })
  /** 1 ÷ the running value, e.g. one person out of a count. */
  | (StepBase<L> & { op: 'reciprocal'; unit: Unit })
  /** The running value squared, or its square root (e.g. from an SD to a variance and back). */
  | (StepBase<L> & { op: 'square'; unit?: Unit })
  | (StepBase<L> & { op: 'sqrt'; unit?: Unit })

export interface Chain<L> {
  title?: L
  steps: Step<L>[]
  /**
   * How to draw the chain: as boxes joined by arrows (the default), or as one formula with its variables
   * listed under it. Short, purely numeric chains read better as a formula; steps that carry evidence as boxes.
   */
  display?: 'boxes' | 'formula'
  /** Symbols for the formula, in LaTeX, by input id or ref id (e.g. { share_men: 'p_{m}' }). Others get x₁, x₂, … */
  symbols?: Record<string, string>
}

export interface CalcTree<L> extends Chain<L> {
  id: string
  title: L
  description?: L
  /** The tree's own symbol in LaTeX, for the left of its formula and wherever another formula uses it. */
  symbol?: string
}

export interface StepResult<L> {
  step: Step<L>
  /** The running value after this step. */
  value: number
  unit: Unit
  /** The number the step used (its operand), when it has one. */
  operand?: number
  /** When the operand is another tree's result: that tree's title and its value (before any 1 − it). */
  ref?: { title?: L; value: number; unit: Unit; oneMinus?: boolean; symbol?: string }
  /** Inputs the step reads or shows. */
  inputs: string[]
  branches?: ChainResult<L>[]
}

export interface ChainResult<L> {
  chain: Chain<L>
  steps: StepResult<L>[]
  value: number
  unit: Unit
}

export interface TreeResult<L> extends ChainResult<L> {
  tree: CalcTree<L>
}

/** Another tree's result, looked up by id. */
export type RefLookup = (id: string) => { value: number; unit: Unit; title?: unknown; symbol?: string }
