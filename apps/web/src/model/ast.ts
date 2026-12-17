import { scoped, type CalcTree, type Chain } from '@repo/calc'
import { tx, type Text } from '../i18n'
import { flattenTree, PRIOR_STEPS, type Branch, type EvidenceItem, type Hypothesis, type ItemCalc, type TreeGroup, type TreeMember } from './types'

/**
 * The whole model as one list of calculations: the shared counts, each case's starting probability, each counted
 * piece of evidence's likelihood for each case, and Bayes' rule over them. Built once, from no values, so it is pure
 * data: it can be saved and loaded (JSON), and evaluating it with any values gives every number the app shows.
 */

export const priorId = (h: string) => `prior:${h}`
export const likelihoodId = (item: string, h: string) => `likelihood:${item}:${h}`
export const factorId = (item: string, h: string) => `factor:${item}:${h}`
export const weightId = (h: string) => `weight:${h}`
/** All of a case's evidence together; a group of it is named under it by its path, e.g. evidence:andersson_alone/gun. */
export const evidenceId = (h: string) => `evidence:${h}`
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
  /** How a case's evidence is grouped (the groups its tab draws); counted pieces it does not list follow on their own. */
  layout?: (h: string) => TreeMember[]
}

/**
 * A case's counted evidence as it is grouped: the layout without the starting probability, each group holding only
 * counted pieces (a group with none is left out), then every counted piece the layout does not list, on its own.
 * The model's evidence calculations and every tab's boxes are both made from this one list.
 */
export function evidenceMembers(layout: TreeMember[], counted: string[]): TreeMember[] {
  const keep = (ms: TreeMember[]): TreeMember[] =>
    ms.flatMap((m): TreeMember[] => {
      if (typeof m === 'string') return m !== PRIOR_STEPS && counted.includes(m) ? [m] : []
      const members = keep(m.members)
      return members.length > 0 ? [{ ...m, members }] : []
    })
  const listed = new Set(flattenTree(layout))
  return [...keep(layout), ...counted.filter((id) => !listed.has(id))]
}

const ref = (id: string, title: Text, unit: string, evidence?: string): Chain<Text> => ({ steps: [{ op: 'start', title, value: { ref: id }, unit, ...(evidence && { evidence }) }] })

export function modelTrees({ hypotheses, branches, items, counted, reference, shared, start, likelihood, scope = (h) => h, layout = () => [] }: Parts): CalcTree<Text>[] {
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

  // Bayes' rule: each case's weight is its start times all its evidence, all cases together are their sum, and a
  // case's probability is its weight over all cases together. All its evidence is the product of every factor (how
  // much likelier each piece of evidence is if it was this case than if it was the reference case; switched-off
  // evidence counts as 1), grouped as its tab groups it: each group is a calculation of its own. Each tab draws
  // these same calculations, and nothing else.
  for (const h of hypotheses) {
    const factors = (ms: TreeMember[], path: string): Chain<Text>[] =>
      ms.map((m) => {
        if (typeof m === 'string') return ref(factorId(m, h.id), short(m), 'factor', m)
        const id = `${path}/${m.id}`
        trees.push(group(id, m, factors(m.members, id)))
        return ref(id, m.title, 'factor')
      })
    const all = factors(evidenceMembers(layout(h.id), counted), evidenceId(h.id))
    trees.push({ id: evidenceId(h.id), title: tx('Likelihood ratio: all evidence', 'Rimlighetskvot: all bevisning'), steps: [{ op: 'product', title: tx('Likelihood ratio: all evidence', 'Rimlighetskvot: all bevisning'), unit: 'factor', branches: all }] })
    trees.push({
      id: weightId(h.id),
      title: name(h),
      steps: [{ op: 'product', title: name(h), unit: 'weight', branches: [ref(priorId(h.id), tx('Start', 'Start'), 'probability'), ref(evidenceId(h.id), tx('Likelihood ratio: all evidence', 'Rimlighetskvot: all bevisning'), 'factor')] }],
    })
  }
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

/** A group of a case's evidence, as a calculation: the product of its pieces' factors and its own groups. */
const group = (id: string, g: TreeGroup, branches: Chain<Text>[]): CalcTree<Text> => ({ id, title: g.title, steps: [{ op: 'product', title: g.title, unit: 'factor', branches }] })
