import { refsIn, type CalcTree, type Chain, type Step } from '@repo/calc'
import { likelihoodId, posteriorId, priorId } from './ast'

/**
 * Whether, and where, the model counts each piece of evidence: read off its calculations alone, so the lists of
 * counted and not counted evidence cannot say anything else than the model does. Nothing here is kept by hand.
 *
 * A piece of evidence is counted when a calculation that feeds the result carries it:
 * - as a factor of its own: a step that is the evidence (`evidence`), which Bayes' rule multiplies in and which can
 *   be switched off;
 * - inside another number: a step it is counted in (`countedHere`), or a box that names it as its reason (a line
 *   that links to it). Then it says where: in a case's starting probability, or in another piece's factor.
 *
 * A calculation the result does not use (a count drawn only for the reader) counts nothing.
 */
export interface EvidenceUse {
  /** A factor of its own: its likelihood multiplies into every case's weight. */
  factor: boolean
  /** What it is counted inside: PRIOR (a starting probability) or the id of the piece of evidence whose factor holds it. */
  within: string[]
  /** The calculations that carry it inside their number, by id. */
  at: string[]
}

/** In `within`: counted in a case's starting probability, before the evidence. */
export const PRIOR = 'prior'

interface Parts {
  trees: CalcTree<unknown>[]
  hypotheses: { id: string }[]
  /** The pieces of evidence with a likelihood of their own, as the calculations were built. */
  counted: string[]
}

/** Every step of a chain, its branches and averages included. */
function stepsOf(c: Chain<unknown>, into: Step<unknown>[] = []): Step<unknown>[] {
  for (const s of c.steps) {
    into.push(s)
    if (s.op === 'sum' || s.op === 'product' || s.op === 'share') for (const b of s.branches) stepsOf(b, into)
    if (s.op === 'average' && s.of) stepsOf(s.of, into)
  }
  return into
}

/** The pieces of evidence a calculation's own steps carry: as a factor, and inside its number. */
function carried(tree: CalcTree<unknown>): { factor: string[]; inside: string[] } {
  const steps = stepsOf(tree)
  return {
    factor: steps.flatMap((s) => (s.evidence ? [s.evidence] : [])),
    inside: steps.flatMap((s) => [...(s.countedHere ?? []), ...(s.lines ?? []).flatMap((l) => (l.link ? [l.link] : []))]),
  }
}

export function evidenceUse({ trees, hypotheses, counted }: Parts): Record<string, EvidenceUse> {
  const byId = new Map(trees.map((t) => [t.id, t]))
  // A reference names a calculation, or a named step of one.
  const owner = new Map(trees.flatMap((t) => stepsOf(t).flatMap((s) => (s.id ? [[s.id, t.id] as const] : []))))
  const uses = (t: CalcTree<unknown>) => [...refsIn(t)].map((id) => (byId.has(id) ? id : owner.get(id))).filter((id): id is string => !!id)
  /** A calculation and everything it is worked out from. */
  const feeding = (roots: string[]): Set<string> => {
    const seen = new Set<string>()
    const walk = (id: string) => {
      const t = byId.get(id)
      if (!t || seen.has(id)) return
      seen.add(id)
      uses(t).forEach(walk)
    }
    roots.forEach(walk)
    return seen
  }

  const use: Record<string, EvidenceUse> = {}
  const at = (id: string) => (use[id] ??= { factor: false, within: [], at: [] })
  const result = feeding(hypotheses.map((h) => posteriorId(h.id)))
  for (const id of result) for (const e of carried(byId.get(id)!).factor) at(e).factor = true

  // Counted inside another number: found from each place Bayes' rule reads (a start, a piece's likelihood), so it
  // can say which.
  const places = [
    { where: PRIOR, roots: hypotheses.map((h) => priorId(h.id)) },
    ...counted.map((item) => ({ where: item, roots: hypotheses.map((h) => likelihoodId(item, h.id)) })),
  ]
  for (const { where, roots } of places)
    for (const id of feeding(roots)) {
      if (!result.has(id)) continue
      for (const e of carried(byId.get(id)!).inside) {
        if (e === where) continue
        if (!at(e).within.includes(where)) at(e).within.push(where)
        if (!at(e).at.includes(id)) at(e).at.push(id)
      }
    }
  return use
}

/** Every piece of evidence any calculation names, whether the result uses that calculation or not. */
export function evidenceNamed(trees: CalcTree<unknown>[]): Set<string> {
  return new Set(trees.flatMap((t) => [...carried(t).factor, ...carried(t).inside]))
}
