import { applyOp, evaluateGraph, graphNodes, inputsUsed as readsInputs, refsFrom, type ChainResult, type GraphNode, type GraphResult } from '@repo/calc'
import type { Text } from '../i18n'
import { modelResults, withEnabled, type Result } from './bayes'
import { likelihoodId, posteriorId, priorId } from './ast'
import { scopeOf } from './likelihoods'
import { flattenTree, PRIOR_STEPS, type Hypothesis, type Input, type Model, type TreeMember, type Values } from './types'

/** The fixed case every factor compares with: against one fixed case the factors multiply exactly, in any order. */
export const REFERENCE = 'illegal_357_holder'

/** The words of a person's graph, in the language shown. */
export interface GraphWords {
  /** A case's name ("Andersson alone"). */
  name: (h: Hypothesis) => string
  /** A person with several cases, by name alone ("Andersson"). */
  person: (h: Hypothesis) => string
  /** A piece of evidence's or a group's title. */
  item: (id: string) => string
  group: (m: Exclude<TreeMember, string>) => { title: string; description?: string }
  startOf: (name: string) => string
  startsNote: string
  evidence: string
  evidenceNote: string
  ifHim: string
  ifReference: string
  others: string
  othersNote: string
  chanceItWas: (name: string) => string
  /** The title of the step that weighs his case against everyone else's, where the box under it already names him. */
  bayes: string
  shareNote: string
  /** A case's weight among all cases (its start times its evidence), by name ("Andersson's weight"). */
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
 *   P(him) = share(his weight, everyone else), his weight = Π(start, evidence): p·F / (p·F + W)
 *
 * - start p: his case's starting probability; with several cases that share all evidence (Andersson alone and
 *   hired), their starting probabilities added up (Σ), so the evidence is counted once.
 * - evidence F: Π of the pieces of evidence; each is how much likelier it is if it was him than if it was the
 *   reference case, a ratio of the two likelihoods.
 * - everyone else W: Σ over every other case of its own start × evidence.
 *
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
 * starts, a case's weight among everyone else's, all the evidence in a weight). It then counts as that identity.
 */
const switchedOff = (n: GraphNode<string>, off: ReadonlySet<string>): GraphNode<string> => ({
  ...n,
  ...(off.has(n.id) && { off: true }),
  ...(n.inputs && { inputs: n.inputs.map((x) => switchedOff(x, off)) }),
})

function graphOf(model: Model, hypId: string, w: GraphWords, off: ReadonlySet<string>): GraphNode<string> {
  const shown = model.hypotheses.find((x) => x.id === hypId)!
  const cases = shown.suspect ? model.hypotheses.filter((x) => x.suspect === shown.suspect) : [shown]
  const enabled = new Set(model.counted)
  const reference = model.reference ?? REFERENCE

  const members = (h: string): TreeMember[] => {
    const layout = model.treeFor?.(h) ?? model.tree ?? []
    const listed = new Set(flattenTree(layout))
    // Items the layout doesn't list still count: each on its own.
    const extra = model.counted.filter((id) => !listed.has(id))
    return [...layout, ...extra]
  }
  const hasEvidence = (m: TreeMember) => flattenTree(typeof m === 'string' ? [m] : m.members).some((id) => enabled.has(id))
  const isStart = (m: TreeMember) => flattenTree(typeof m === 'string' ? [m] : m.members).includes(PRIOR_STEPS)

  /** A piece of evidence or a group of them, for case h, as a factor against the reference. */
  const factor = (m: TreeMember, h: string, path: string): GraphNode<string> => {
    if (typeof m === 'string') {
      return {
        id: `${path}/${m}`,
        title: w.item(m),
        unit: 'factor',
        op: 'ratio',
        fold: true,
        // Some items are one card with their formula inside (the app draws it), not their two likelihoods.
        view: model.formulaCards?.includes(m) ? 'formula' : undefined,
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
      inputs: m.members.filter((x) => !isStart(x) && hasEvidence(x)).map((x) => factor(x, h, `${path}/${m.id}`)),
    }
  }

  const evidence = (h: string, fold: boolean): GraphNode<string> => ({
    id: `evidence:${h}`,
    title: w.evidence,
    description: w.evidenceNote,
    unit: 'factor',
    op: 'product',
    fold,
    inputs: members(h)
      .filter((m) => !isStart(m) && hasEvidence(m))
      .map((m) => factor(m, h, `evidence:${h}`)),
  })
  const start = (h: Hypothesis): GraphNode<string> => ({ id: nodeId.start(h.id), title: w.startOf(w.name(h)), ref: priorId(h.id), unit: 'probability', view: 'start' })
  /** A case's weight among all cases: its start × its evidence. */
  const weight = (h: Hypothesis): GraphNode<string> => ({ id: `weight:${h.id}`, title: w.name(h), unit: 'weight', op: 'product', fold: true, inputs: [start(h), evidence(h.id, true)] })
  const everyoneElse = (except: Hypothesis[]): GraphNode<string> => ({
    id: `others:${except.map((x) => x.id).join('+')}`,
    symbol: 'W',
    title: w.others,
    description: w.othersNote,
    unit: 'weight',
    op: 'sum',
    fold: true,
    inputs: model.hypotheses.filter((x) => !except.includes(x)).map(weight),
  })
  const shareOf = (group: Hypothesis[], name: string, title = w.chanceItWas(name)): GraphNode<string> => ({
    id: `share:${group.map((x) => x.id).join('+')}`,
    title,
    description: w.shareNote,
    unit: 'probability',
    op: 'share',
    inputs: [
      // His weight: his start times his evidence, its own Π, drawn as such.
      {
        id: `weight-of:${group.map((x) => x.id).join('+')}`,
        title: w.weight(name),
        description: w.weightNote,
        unit: 'weight',
        op: 'product',
        inputs: [
          { ...(group.length === 1 ? start(group[0]) : { id: `starts:${group.map((x) => x.id).join('+')}`, title: w.startOf(name), description: w.startsNote, unit: 'probability', op: 'sum', inputs: group.map(start) }), symbol: 'p' },
          { ...evidence(group[0].id, false), symbol: 'F' },
        ],
      },
      everyoneElse(group),
    ],
  })

  const personName = cases.length > 1 ? w.person(cases.find((x) => x.branch === 'lone') ?? shown) : w.name(shown)
  if (cases.length === 1) return shareOf(cases, personName, w.bayes)
  // His cases share every likelihood (same gun, same witnesses, same behaviour): one evidence for all of them.
  // Read off the calculations: every piece of evidence worked out the same way in each of his cases.
  const steps = (item: string, h: string) => JSON.stringify(model.trees.find((t) => t.id === likelihoodId(item, h))?.steps)
  const same = cases.every((x) => scopeOf(x.id) === scopeOf(cases[0].id) && model.counted.every((item) => steps(item, x.id) === steps(item, cases[0].id)))
  if (same) return shareOf(cases, personName, w.bayes)
  return { id: `person:${shown.suspect}`, title: w.chanceItWas(personName), description: w.sumNote, unit: 'probability', op: 'sum', inputs: cases.map((x) => ({ ...shareOf([x], w.name(x)), fold: true })) }
}

/**
 * The probability it was not him, from the graph: everyone else's weight over all of it, W / (p·F + W), so a tiny
 * doubt keeps its digits (1 − 99.9999% would not).
 */
export function doubtOf(r: GraphResult<string>): number {
  if (r.node.op === 'share') {
    const [mine, others] = r.inputs.map((x) => x.value)
    return applyOp('share', [others, mine])
  }
  return 1 - r.value
}

/** Plain words, for tests and anywhere no language is chosen. */
const en = (x: Text | undefined) => (x === undefined ? undefined : typeof x === 'string' ? x : x.en)
export const plainWords = (model: Model): GraphWords => ({
  name: (h) => en(h.name)!,
  person: (h) => en(h.short)!,
  item: (id) => en(model.treeTitles?.[id] ?? model.items.find((i) => i.id === id)?.short) ?? id,
  group: (m) => ({ title: en(m.title)!, description: en(m.short ?? m.description) }),
  startOf: (n) => `Starting probability: ${n}`,
  startsNote: 'His cases added up.',
  evidence: 'All evidence considered',
  evidenceNote: 'Every piece of evidence multiplied.',
  ifHim: 'If it was him',
  ifReference: 'If it was the reference case',
  others: 'Everyone else',
  othersNote: 'Every other case’s start × evidence, added up.',
  chanceItWas: (n) => `Probability it was ${n}`,
  bayes: 'Bayes’ rule',
  shareNote: 'His weight as a part of all the weight.',
  weight: (n) => `${n}’s weight`,
  weightNote: 'His starting probability times all the evidence.',
  sumNote: 'His cases added up.',
})

/** The pieces of evidence a switchable node stands for (a piece, or a group of them); none for any other node. */
export function switchable(r: GraphResult<string>): string[] {
  if (r.node.unit !== 'factor' || !r.node.id.includes('/')) return []
  return graphNodes(r)
    .filter((x) => x.node.op === 'ratio')
    .map((x) => x.node.id.split('/').pop()!)
}

/** The counted items a result leaves out: switched off in the graph. */
const offIn = (model: Model, result: Result) => new Set(model.counted.filter((id) => !result.items.some((r) => r.id === id)))

/** A person's graph worked out from the model's calculations. */
export const personGraphResult = (model: Model, result: Result, hypId: string, w: GraphWords, off: ReadonlySet<string> = offIn(model, result)) =>
  evaluateGraph(personGraph(model, hypId, w, off), refsFrom(result.trees))

/** A person's probability and the doubt left, worked out from the graph. */
export function personResult(model: Model, result: Result, hypId: string) {
  const r = personGraphResult(model, result, hypId, plainWords(model))
  return { p: r.value, doubt: doubtOf(r) }
}

/**
 * The inputs a person's probability depends on: every input his cases' calculations read, down to the counts,
 * switched-off evidence left out. Read off the model's calculations, so no hand-kept list can miss one; through
 * "everyone else" most inputs matter to everyone.
 */
export function inputsUsed(model: Model, values: Values, enabled: Set<string>, hypId: string): Input[] {
  const trees = modelResults(model, withEnabled(model, values, enabled))
  const shown = model.hypotheses.find((x) => x.id === hypId)!
  const cases = shown.suspect ? model.hypotheses.filter((x) => x.suspect === shown.suspect) : [shown]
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
