import { evaluateGraph, type GraphNode } from '@repo/calc'

/**
 * The small made-up model the "How the model works" page draws: two suspects, A and B, among everyone who could
 * have done it, and one piece of evidence (the killer had a kind of gun that A owns). It is built as the same kind
 * of graph as a suspect's tree and drawn by the same boxes, so the page shows how the real model works.
 */

/** The demo's two inputs. Everything else in it is worked out from these. */
export const DEMO = { people: 1000, gunShare: 1 / 100 }

export type DemoCase = 'a' | 'b' | 'others'
export const DEMO_CASES: DemoCase[] = ['a', 'b', 'others']

/** How likely the evidence is in each case: certain if it was A, who owns that kind of gun; otherwise as common as in everyone. */
const evidenceIf = (k: DemoCase, d = DEMO) => (k === 'a' ? 1 : d.gunShare)

/** The words the graph is labelled with, in the page's language. */
export interface DemoWords {
  name: Record<DemoCase, string>
  one: string
  allBut: string
  people: string
  evidenceIf: (who: string) => string
  someoneElse: string
  start: (who: string) => string
  evidence: (who: string) => string
  weight: (who: string) => string
  others: string
  othersNote: string
  probability: (who: string) => string
  bayes: string
}

/** A case's starting probability: one person among everyone who could have done it (for everyone else: all the rest). */
function start(k: DemoCase, w: DemoWords, d = DEMO): GraphNode<string> {
  return {
    id: `start/${k}`,
    title: w.start(w.name[k]),
    unit: 'probability',
    op: 'ratio',
    fold: true,
    inputs: [
      { id: `start/${k}/count`, title: k === 'others' ? w.allBut : w.one, value: k === 'others' ? d.people - 2 : 1, unit: 'count' },
      { id: `start/${k}/people`, title: w.people, value: d.people, unit: 'count' },
    ],
  }
}

/** A case's evidence factor: how much likelier the evidence is if it was this case than if it was someone else. */
function evidence(k: DemoCase, w: DemoWords, d = DEMO): GraphNode<string> {
  return {
    id: `evidence/${k}`,
    title: w.evidence(w.name[k]),
    unit: 'factor',
    op: 'ratio',
    fold: true,
    inputs: [
      { id: `evidence/${k}/if`, title: w.evidenceIf(w.name[k]), value: evidenceIf(k, d), unit: 'probability' },
      { id: `evidence/${k}/else`, title: w.evidenceIf(w.someoneElse), value: d.gunShare, unit: 'probability' },
    ],
  }
}

/** The probability of one case, by Bayes' rule: its start times its evidence, over that plus everyone else's. */
export function demoGraph(k: DemoCase, w: DemoWords, d = DEMO): GraphNode<string> {
  const rest = DEMO_CASES.filter((x) => x !== k)
  return {
    id: `demo/${k}`,
    title: w.probability(w.name[k]),
    description: w.bayes,
    unit: 'probability',
    op: 'share',
    inputs: [
      // The case's weight: its start times its evidence, its own Π.
      { id: `weight/${k}`, title: w.weight(w.name[k]), unit: 'weight', op: 'product', inputs: [{ ...start(k, w, d), symbol: 'p' }, { ...evidence(k, w, d), symbol: 'F' }] },
      {
        id: `others/${k}`,
        title: w.others,
        description: w.othersNote,
        unit: 'weight',
        op: 'sum',
        fold: true,
        symbol: 'W',
        inputs: rest.map((x) => ({ id: `weight/${k}/${x}`, title: w.weight(w.name[x]), unit: 'weight', op: 'product' as const, fold: true, inputs: [start(x, w, d), evidence(x, w, d)] })),
      },
    ],
  }
}

/** Every case's probability in the demo, each worked out by its own graph. They add up to 1. */
export function demoProbabilities(w: DemoWords, d = DEMO): Record<DemoCase, number> {
  return Object.fromEntries(DEMO_CASES.map((k) => [k, evaluateGraph(demoGraph(k, w, d)).value])) as Record<DemoCase, number>
}
