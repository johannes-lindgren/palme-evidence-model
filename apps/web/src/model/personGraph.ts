import { err, evaluateGraph, graphNodes, inputsUsed as readsInputs, map, ok, refsFrom, resultOf, switchableIn, type ChainResult, type GraphNode, type GraphResult, type Result as Value } from '@repo/calc'
import type { Text } from '../i18n'
import { modelResults, withEnabled, type Result } from './bayes'
import { evidenceId, evidenceMembers, factorId, likelihoodId, posteriorId, priorId, TOTAL_ID, weightId } from './ast'
import { scopeOf } from './likelihoods'
import { flattenTree, type Hypothesis, type Input, type Model, type TreeMember, type Values } from './types'

/** The fixed case every factor compares with: against one fixed case the factors multiply exactly, in any order. */
export const REFERENCE = 'illegal_357_holder'

/** The words of a person's graph, in the language shown. */
export interface GraphWords {
  /** A case's name as this tab says it ("Andersson" in his own tab). */
  name: (h: Hypothesis) => string
  /** A case's full name, the same in every tab ("Andersson shot him", "Pettersson alone"). */
  caseName: (h: Hypothesis) => string
  /** A person with several cases, by name alone ("Andersson"). */
  person: (h: Hypothesis) => string
  /** A piece of evidence's or a group's title. */
  item: (id: string) => string
  /** What a piece of evidence's box is: its likelihood ratio. */
  ratioNote: string
  group: (m: Exclude<TreeMember, string>) => { title: string; description?: string }
  startOf: (name: string) => string
  startsNote: string
  evidence: string
  evidenceNote: string
  ifHim: string
  ifReference: string
  /** Every case's weight added up: the bottom of every case's fraction. */
  all: string
  allNote: string
  /** The title of the last step of Bayes' rule, his weight over all cases' weight together. */
  normalise: string
  normaliseNote: string
  /** A case's weight among all cases (its start times its evidence), by name ("Weight: Andersson shot him"). */
  weight: (name: string) => string
  weightNote: string
  sumNote: string
}

/** Node ids, so the app can find a node and draw its own card for it. */
export const nodeId = {
  start: (h: string) => `start:${h}`,
  likelihood: (item: string, h: string) => `likelihood:${item}:${h}`,
  reference: (item: string, h: string) => `reference:${item}:${h}`,
}

/**
 * One person's probability as a graph, every input named, down to the starting probabilities and each piece of
 * evidence's likelihoods (which the app's own cards break down further):
 *
 *   P(him) = w ÷ T, his weight w = p · F, all cases together T = Σ of every case's weight
 *
 * - start p: his case's starting probability; with several cases that share all evidence (Andersson alone and
 *   hired), their starting probabilities added up (Σ), so the evidence is counted once.
 * - evidence F: Π of the pieces of evidence; each is how much likelier it is if it was him than if it was the
 *   reference case, a ratio of the two likelihoods.
 * - all cases together T: Σ over every case, his own included, of its own weight p · F.
 *
 * Every case's weight and T are the same nodes in every tab (the shared model); only the last box, w ÷ T, is his.
 * Cases whose evidence differs are each worked out this way and added up.
 *
 * `result` should hold every piece of evidence; those in `off` stay in the graph switched off (×1), so the graph
 * equals the result with them left out.
 */
export function personGraph(model: Model, hypId: string, w: GraphWords, off: ReadonlySet<string> = new Set()): GraphNode<string> {
  return switchedOff(graphOf(model, hypId, w, off), off)
}

/**
 * Any other node switched off by its own id: one whose operator has an identity at its place (a start in a sum of
 * starts, all the evidence in a weight, all cases together under his weight). It then counts as that identity.
 */
const switchedOff = (n: GraphNode<string>, off: ReadonlySet<string>): GraphNode<string> => ({
  ...n,
  ...(off.has(n.id) && { off: true }),
  ...(n.inputs && { inputs: n.inputs.map((x) => switchedOff(x, off)) }),
})

/** A person's cases: every case with him as the suspect (Andersson alone, hired), or the one case shown. */
export function casesOf(model: Model, hypId: string): Hypothesis[] {
  const shown = model.hypotheses.find((x) => x.id === hypId)!
  return shown.suspect ? model.hypotheses.filter((x) => x.suspect === shown.suspect) : [shown]
}

function graphOf(model: Model, hypId: string, w: GraphWords, off: ReadonlySet<string>): GraphNode<string> {
  const shown = model.hypotheses.find((x) => x.id === hypId)!
  const cases = casesOf(model, hypId)
  const enabled = new Set(model.counted)
  const reference = model.reference ?? REFERENCE

  /** A case's counted evidence, grouped as the model groups it (the same list makes the model's calculations). */
  const members = (h: string): TreeMember[] => evidenceMembers(model.treeFor?.(h) ?? model.tree ?? [], model.counted)

  /**
   * A piece of evidence or a group of them, for case h, as a factor against the reference: the model's own factor
   * (factor:<piece>:<case>) or group (evidence:<case>/<group>), by its id.
   */
  const factor = (m: TreeMember, h: string, path: string): GraphNode<string> => {
    if (typeof m === 'string') {
      return {
        id: factorId(m, h),
        title: w.item(m),
        description: w.ratioNote,
        unit: 'factor',
        op: 'ratio',
        fold: true,
        // Switched off, it stays in the graph and counts as ×1, for him and for every other case alike.
        off: off.has(m),
        inputs: [
          { id: nodeId.likelihood(m, h), title: w.ifHim, ref: likelihoodId(m, h), unit: 'likelihood', view: 'likelihood' },
          { id: nodeId.reference(m, h), title: w.ifReference, ref: likelihoodId(m, reference), unit: 'likelihood', view: 'reference' },
        ],
      }
    }
    const g = w.group(m)
    return {
      id: `${path}/${m.id}`,
      ...g,
      unit: 'factor',
      op: 'product',
      fold: true,
      // Every piece in it switched off: the group is off too.
      off: flattenTree(m.members).filter((id) => enabled.has(id)).every((id) => off.has(id)),
      inputs: m.members.map((x) => factor(x, h, `${path}/${m.id}`)),
    }
  }

  const evidence = (h: string, fold: boolean): GraphNode<string> => ({
    id: evidenceId(h),
    title: w.evidence,
    description: w.evidenceNote,
    unit: 'factor',
    op: 'product',
    fold,
    inputs: members(h).map((m) => factor(m, h, evidenceId(h))),
  })
  const start = (h: Hypothesis): GraphNode<string> => ({ id: nodeId.start(h.id), title: w.startOf(w.person(h)), ref: priorId(h.id), unit: 'probability', view: 'start' })
  /**
   * A case's weight among all cases: its start (p) times its evidence (F). One node per case, the model's own
   * weight:<case>, the same in every tab: drawn open on top of his fraction, and folded in all cases together.
   */
  const weight = (h: Hypothesis, open = false): GraphNode<string> => ({
    id: weightId(h.id),
    key: h.id,
    title: w.weight(w.caseName(h)),
    description: w.weightNote,
    unit: 'weight',
    op: 'product',
    fold: !open,
    inputs: [
      { ...start(h), symbol: 'p' },
      { ...evidence(h.id, !open), symbol: 'F' },
    ],
  })
  /** All cases together: every case's weight added up, his own included. The model's own total, the same in every tab. */
  const all: GraphNode<string> = {
    id: TOTAL_ID,
    symbol: 'T',
    title: w.all,
    description: w.allNote,
    unit: 'weight',
    op: 'sum',
    fold: true,
    inputs: model.hypotheses.map((x) => weight(x)),
  }

  const personName = cases.length > 1 ? w.person(cases.find((x) => x.branch === 'lone') ?? shown) : w.name(shown)
  // His cases share every likelihood (same gun, same witnesses, same behaviour): one evidence for all of them.
  // Read off the calculations: every piece of evidence worked out the same way in each of his cases.
  const steps = (item: string, h: string) => JSON.stringify(model.trees.find((t) => t.id === likelihoodId(item, h))?.steps)
  const same = cases.every((x) => scopeOf(x.id) === scopeOf(cases[0].id) && model.counted.every((item) => steps(item, x.id) === steps(item, cases[0].id)))
  const ids = cases.map((x) => x.id).join('+')
  // His weight: his case's own weight. With several cases, their starts added up times the evidence they share, or
  // each case's weight added up where their evidence differs.
  const mine: GraphNode<string> =
    cases.length === 1
      ? weight(cases[0], true)
      : same
        ? {
            id: `weight-of:${ids}`,
            title: w.weight(personName),
            description: w.weightNote,
            unit: 'weight',
            op: 'product',
            inputs: [
              { id: `starts:${ids}`, symbol: 'p', title: w.startOf(personName), description: w.startsNote, unit: 'probability', op: 'sum', inputs: cases.map(start) },
              { ...evidence(cases[0].id, false), symbol: 'F' },
            ],
          }
        : { id: `weights:${ids}`, title: w.weight(personName), description: w.sumNote, unit: 'weight', op: 'sum', inputs: cases.map((x) => weight(x, true)) }
  // His probability: the model's own posterior of his case; with several cases, his weights over all of them.
  return bayesRule(cases.length === 1 ? posteriorId(cases[0].id) : `share:${ids}`, { title: w.normalise, note: w.normaliseNote }, mine, all)
}

/**
 * The last step of Bayes' rule, as every view draws it (a suspect's tab, the demo): normalisation, his weight as a
 * part of all cases' weight together, w ÷ T. Both are named calculations shared by every view; only this last box
 * is his own. The steps before it are his weight (prior times likelihood) and all cases together (their sum).
 */
export function bayesRule(id: string, words: { title: string; note?: string }, mine: GraphNode<string>, all: GraphNode<string>): GraphNode<string> {
  return { id, title: words.title, description: words.note, unit: 'probability', op: 'ratio', inputs: [{ ...mine, symbol: 'w' }, all] }
}

/** Every case's graph, as each tab draws it: together they are the shared model with each case's own last box. */
export const everyGraph = (model: Model, w: GraphWords): GraphNode<string>[] => model.hypotheses.map((h) => graphOf(model, h.id, w, new Set()))

/**
 * The boxes of a person's graph that can be switched off: where every operator the box goes into, in every case's
 * graph, has an identity. A case's weight is the top of its own case's fraction, so none has a switch.
 */
export const switchableBoxes = (model: Model, w: GraphWords): Set<string> => switchableIn(everyGraph(model, w))

/**
 * The probability it was not him, from the graph: every other case's weight in all cases together, added up, over
 * all of them, (T − w) / T, so a tiny doubt keeps its digits (1 − 99.9999% would not). `cases`: his cases.
 */
export function doubtOf(r: GraphResult<string>, cases: string[]): Value {
  if (!r.ok) return err(r.error)
  const all = r.node.op === 'ratio' ? r.inputs[1] : undefined
  if (all?.ok && all.node.op === 'sum' && !all.node.off) {
    const others = all.inputs.filter((x) => !cases.includes(x.node.key ?? x.node.id))
    if (others.every((x) => x.ok)) return ok(others.reduce((a, x) => a + (x.ok ? x.value : 0), 0) / all.value)
  }
  return map(r, (p) => 1 - p)
}

/** Plain words, for tests and anywhere no language is chosen. */
const en = (x: Text | undefined) => (x === undefined ? undefined : typeof x === 'string' ? x : x.en)
export const plainWords = (model: Model): GraphWords => ({
  name: (h) => en(h.name)!,
  caseName: (h) => en(h.name)!,
  person: (h) => en(h.short)!,
  item: (id) => en(model.treeTitles?.[id] ?? model.items.find((i) => i.id === id)?.short) ?? id,
  group: (m) => ({ title: en(m.title)!, description: en(m.short ?? m.description) }),
  ratioNote: 'Likelihood ratio.',
  startOf: (n) => `Starting probability: ${n}`,
  startsNote: 'His cases added up.',
  evidence: 'All evidence considered',
  evidenceNote: 'Every piece of evidence multiplied.',
  ifHim: 'If it was him',
  ifReference: 'If it was the reference case',
  all: 'All cases together',
  allNote: 'Every case’s weight added up, his own included.',
  normalise: 'Normalisation',
  normaliseNote: 'The last step of Bayes’ rule: his weight as a part of all cases’ weight together.',
  weight: (n) => `Weight: ${n}`,
  weightNote: 'The case’s starting probability times all its evidence.',
  sumNote: 'His cases added up.',
})

/** The piece of evidence a factor box stands for (factor:<piece>:<case>); none for any other box. */
export const pieceOf = (id: string): string | undefined => (id.startsWith('factor:') ? id.split(':')[1] : undefined)

/** The pieces of evidence a switchable node stands for (a piece, or a group of them); none for any other node. */
export function switchable(r: GraphResult<string>): string[] {
  if (r.node.unit !== 'factor' || !(pieceOf(r.node.id) || r.node.id.includes('/'))) return []
  return graphNodes(r).flatMap((x) => pieceOf(x.node.id) ?? [])
}

/** The counted items a result leaves out: switched off in the graph. */
const offIn = (model: Model, result: Result) => new Set(model.counted.filter((id) => !result.items.some((r) => r.id === id)))

/** A person's graph worked out from the model's calculations. */
export const personGraphResult = (model: Model, result: Result, hypId: string, w: GraphWords, off: ReadonlySet<string> = offIn(model, result)) =>
  evaluateGraph(personGraph(model, hypId, w, off), refsFrom(result.trees))

/** A person's probability and the doubt left, worked out from the graph; `off`: what is switched off, as his tab has it. */
export function personResult(model: Model, result: Result, hypId: string, off?: ReadonlySet<string>): { p: Value; doubt: Value } {
  const r = personGraphResult(model, result, hypId, plainWords(model), off)
  return { p: resultOf(r), doubt: doubtOf(r, casesOf(model, hypId).map((x) => x.id)) }
}

/**
 * The inputs a person's probability depends on: every input his cases' calculations read, down to the counts,
 * switched-off evidence left out. Read off the model's calculations, so no hand-kept list can miss one; through
 * "everyone else" most inputs matter to everyone.
 */
export function inputsUsed(model: Model, values: Values, enabled: Set<string>, hypId: string): Input[] {
  const trees = modelResults(model, withEnabled(model, values, enabled))
  const cases = casesOf(model, hypId)
  const used = new Set<string>()
  for (const h of cases) readsInputs(trees[posteriorId(h.id)], used)
  return model.inputs.filter((i) => used.has(i.id) && Number.isFinite(values[i.id]))
}

/** Every parameter a node of the graph depends on: the AST walked from each calculation it and its inputs refer to. */
export function graphInputs(r: GraphResult<unknown>, trees: Record<string, ChainResult<unknown>>, into = new Set<string>()): string[] {
  const ref = r.node.ref
  if (ref && trees[ref]) readsInputs(trees[ref], into)
  for (const x of r.inputs) graphInputs(x, trees, into)
  return [...into]
}
