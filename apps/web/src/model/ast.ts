import { scoped, type CalcTree, type Chain } from '@repo/calc'
import { tx, type Text } from '../i18n'
import type { Branch, EvidenceItem, Hypothesis, ItemCalc } from './types'

/**
 * The whole model as one list of calculations: the shared counts, each case's starting probability, each counted
 * piece of evidence's likelihood for each case, and Bayes' rule over them. Built once, from no values, so it is pure
 * data: it can be saved and loaded (JSON), and evaluating it with any values gives every number the app shows.
 */

export const priorId = (h: string) => `prior:${h}`
export const likelihoodId = (item: string, h: string) => `likelihood:${item}:${h}`
export const factorId = (item: string, h: string) => `factor:${item}:${h}`
export const weightId = (h: string) => `weight:${h}`
export const posteriorId = (h: string) => `posterior:${h}`
export const TOTAL_ID = 'total'
export const branchId = (b: string) => `branch:${b}`
/** A part of an item's likelihood, for one scope (a suspect): its own calculations are named under both. */
export const partId = (item: string, scope: string, id: string) => `${item}:${scope}:${id}`

interface Parts {
  hypotheses: Hypothesis[]
  branches: Branch[]
  items: EvidenceItem[]
  /** The counted items, in the order they multiply in. */
  counted: string[]
  /** The case every factor compares with. */
  reference: string
  /** The shared counts and any other named calculations (e.g. the ranges the texts quote). */
  shared: CalcTree<Text>[]
  /** A case's starting probability. */
  start: (h: string) => Chain<Text>
  /** A counted item's likelihood for a case. */
  likelihood: (item: string, h: string) => ItemCalc
  /** Cases whose likelihoods are the same calculation share a scope (Andersson alone and hired); its parts are built once. */
  scope?: (h: string) => string
}

const ref = (id: string, title: Text, unit: string, evidence?: string): Chain<Text> => ({ steps: [{ op: 'start', title, value: { ref: id }, unit, ...(evidence && { evidence }) }] })

export function modelTrees({ hypotheses, branches, items, counted, reference, shared, start, likelihood, scope = (h) => h }: Parts): CalcTree<Text>[] {
  const trees: CalcTree<Text>[] = [...shared]
  const name = (h: Hypothesis) => h.name
  const short = (id: string) => items.find((i) => i.id === id)?.short ?? tx(id, id)

  for (const h of hypotheses) trees.push({ ...start(h.id), id: priorId(h.id), title: name(h) })

  // Each item's likelihood per case. A likelihood's own parts are named under the item and the suspect, so the
  // same parts for Andersson alone and Andersson hired are one calculation.
  const parts = new Set<string>()
  for (const item of counted)
    for (const h of hypotheses) {
      const own = likelihood(item, h.id)
      const c = scoped(partId(item, scope(h.id), ''), own.parts, own.chain)
      for (const p of c.parts)
        if (!parts.has(p.id)) {
          parts.add(p.id)
          trees.push(p)
        }
      trees.push({ ...c.chain, id: likelihoodId(item, h.id), title: short(item) })
      // The factor: how many times likelier the evidence is if it was this case than the reference case.
      trees.push({
        id: factorId(item, h.id),
        title: short(item),
        steps: [
          { op: 'start', title: short(item), value: { ref: likelihoodId(item, h.id) }, unit: 'ratio' },
          { op: 'divide', title: tx('Compared with the reference case', 'Jämfört med jämförelsefallet'), by: { ref: likelihoodId(item, reference) }, unit: 'factor' },
        ],
      })
    }

  // Bayes' rule: each case's weight is its start times every factor (how much likelier each piece of evidence is
  // if it was this case than if it was the reference case; switched-off evidence counts as 1), all cases together
  // are their sum, and a case's probability is its weight over all cases together. Each tab draws these same
  // calculations; its own last box is the weight over the total.
  for (const h of hypotheses)
    trees.push({
      id: weightId(h.id),
      title: name(h),
      steps: [
        {
          op: 'product',
          title: name(h),
          unit: 'weight',
          branches: [ref(priorId(h.id), tx('Start', 'Start'), 'probability'), ...counted.map((i) => ref(factorId(i, h.id), short(i), 'factor', i))],
        },
      ],
    })
  trees.push({ id: TOTAL_ID, title: tx('All cases together', 'Alla fall tillsammans'), steps: [{ op: 'sum', title: tx('All cases together', 'Alla fall tillsammans'), unit: 'weight', branches: hypotheses.map((h) => ref(weightId(h.id), name(h), 'weight')) }] })
  for (const h of hypotheses)
    trees.push({
      id: posteriorId(h.id),
      title: name(h),
      steps: [
        { op: 'start', title: name(h), value: { ref: weightId(h.id) }, unit: 'weight' },
        { op: 'divide', title: tx('All cases together', 'Alla fall tillsammans'), by: { ref: TOTAL_ID }, unit: 'probability' },
      ],
    })
  // Each branch (lone gunman, plot): the sum of its cases' probabilities.
  for (const b of branches)
    trees.push({
      id: branchId(b.id),
      title: b.name,
      steps: [{ op: 'sum', title: b.name, unit: 'probability', branches: hypotheses.filter((h) => h.branch === b.id).map((h) => ref(posteriorId(h.id), name(h), 'probability')) }],
    })
  return trees
}
