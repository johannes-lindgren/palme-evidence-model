import type { Folds } from '@repo/calc-view'
import type { Text } from '../i18n'
import type { CalcTree, Chain, Range, Result } from '@repo/calc'

/**
 * How well a number is backed, following the handover's labels:
 * sourced, sourced (stand-in), rough estimate, guess, check, source needed.
 * Display names live in i18n.ts.
 */
export type Status = 'sourced' | 'standin' | 'rough' | 'guess' | 'check' | 'needed'

/** A global parameter: one number with its provenance. NaN means "no value yet". */
export interface Input {
  id: string
  label: Text
  value: number
  unit?: string
  /** What the value can be (data/ranges.ts). Outside it, its field is marked and what is worked out from it is an error. */
  range?: Range
  status: Status
  /**
   * A share known by counting, x of n: value is x, total is n (stored as its own value, totalOf(id)). Read by
   * a beta step as Beta(x + 1, n − x + 1).
   */
  total?: number
  source?: Text
  /** Longer explanation of where the value comes from. Read-only for now; editable once there is a backend. */
  info?: Text
}

/** A branch of the hypothesis tree: lone gunman or plot. */
export interface Branch {
  id: string
  name: Text
}

/** A leaf of the hypothesis tree. Leaves are mutually exclusive and exhaustive. */
export interface Hypothesis {
  id: string
  name: Text
  /** Short name for compact views. */
  short: Text
  branch: string
  /** Named suspect this leaf belongs to, if any (e.g. "andersson"). */
  suspect?: string
}

export type Values = Record<string, number>
/** A worked-out value per case, or why there is none. */
export type PerHypothesis = Record<string, Result>

/**
 * One piece of evidence, as in evidence.json, with whether the model counts it.
 *
 * Whether it counts is not written down anywhere: it is read off the model's calculations (evidenceUse.ts). A piece
 * is counted as a factor of its own (`counted`: a likelihood per hypothesis in likelihoods.ts, multiplied into the
 * result) or inside another number (`countedIn`: a starting probability, or another piece's factor). A piece that no
 * calculation carries is only listed: it never enters the result.
 */
export interface EvidenceItem {
  id: string
  /** Short title for trees, e.g. "Height". */
  short: Text
  title: Text
  description: Text
  /** One short line for the tree box; the full description is in the opened evidence. */
  summary?: Text
  /** The formula as written in the handover. */
  formula: Text
  comment: Text
  /** "shared", or the suspects it is about. */
  appliesTo: 'shared' | string[]
  overlaps: string[]
  sources: string[]
  /** Parameters listed with the item: each is read by the calculations that count it. */
  inputs: string[]
  /** From the calculations: what it is counted inside, PRIOR (a starting probability) or another piece's id. */
  countedIn?: string[]
  /** From the calculations: it multiplies into the result, with its own likelihood calculation. */
  counted?: boolean
}

/** Whether the model counts a piece of evidence at all: as a factor of its own, or inside another number. */
export const isCounted = (i: EvidenceItem) => !!i.counted || (i.countedIn?.length ?? 0) > 0

/** A named set of parameter values; anything not listed keeps its default. */
export interface Preset {
  id: string
  name: Text
  note: Text
  values: Partial<Values>
}

/**
 * A dashed frame around boxes in a person's tree. It only groups: each box keeps its own number,
 * and the frame shows what its boxes add up to. Members are item ids, PRIOR_STEPS or nested groups.
 */
export interface TreeGroup {
  id: string
  title: Text
  /** Shown under the title: what the group means. */
  description?: Text
  /** A few words instead of the description where room is short (a branch of the fork). */
  short?: Text
  members: TreeMember[]
  /** Shown collapsed at first: only the title, description and value, with a button to show the boxes. */
  collapsed?: boolean
}

/** A box title in a person's tree that says what the box's number is, per item id. */
export type TreeTitles = Record<string, Text>
export type TreeMember = string | TreeGroup
/** Tree member that stands for the starting-probability boxes. */
export const PRIOR_STEPS = 'prior'

/** Every item id (and PRIOR_STEPS) in a list of tree members, top to bottom. */
export function flattenTree(members: TreeMember[]): string[] {
  return members.flatMap((m) => (typeof m === 'string' ? [m] : flattenTree(m.members)))
}

/** How a piece of evidence is worked out for one suspect: parts drawn as nodes first, each feeding the next, then a chain ending in the likelihood. */
export interface ItemCalc {
  parts: CalcTree<Text>[]
  chain: Chain<Text>
}

export interface Model {
  /** How a person's tree is laid out, top to bottom. Items not listed follow at the end. */
  tree?: TreeMember[]
  /** A suspect's own layout, when it differs from `tree` (e.g. another suspect's evidence in one node). */
  treeFor?: (hypId: string) => TreeMember[]
  /** A suspect's tree's exceptions to which boxes start folded (reused calculations do, other boxes don't). */
  foldsFor?: (hypId: string) => Folds
  /** An item's calculation for one suspect, drawn inside its likelihood node. */
  /** An item's own calculation for one suspect (by suspect id) or one hypothesis without a suspect (by hypothesis id). */
  itemCalc?: (itemId: string, who: string, v: Values) => ItemCalc | undefined
  /** The whole model as calculations (ast.ts): built once, from no values; every number comes from evaluating it. */
  trees: CalcTree<Text>[]
  /** The counted items, in the order they multiply in. */
  counted: string[]
  /** Items drawn in the suspect's tree as one card that unfolds to its own calculation as a formula, not into its two likelihoods. */
  formulaCards?: string[]
  /** Box titles in the tree, saying what each box's number is. Missing: the item's short title. */
  treeTitles?: TreeTitles
  /** Titles of the box before each comparison: how likely the evidence is if he was the killer. */
  likelihoodTitles?: TreeTitles
  /** Counts shown above the tabs (people, guns), as calculation trees the tabs can refer to. */
  facts?: { title: Text; trees: CalcTree<Text>[]; columns?: string; /** This section's exceptions to which boxes start folded. */ folds?: Folds }[]
  /** A suspect's starting probability as a calculation chain that may refer to the counts. Missing: one box for the whole prior. */
  start?: (hypId: string) => Chain<Text> | undefined
  branches: Branch[]
  hypotheses: Hypothesis[]
  inputs: Input[]
  presets: Preset[]
  items: EvidenceItem[]
  /**
   * The case every factor compares with (e.g. someone with an illegal .357). Against one fixed case the factors
   * multiply exactly and their order means nothing; every view shows the same factor for the same evidence.
   * Missing: each factor is against everyone else, weighted by their probabilities just before it.
   */
  reference?: string
}
