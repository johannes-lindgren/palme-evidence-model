import { evaluateGraph, must, type GraphNode } from '@repo/calc'
import { bayesRule } from './personGraph'

/**
 * The small made-up model the "How the model works" page draws: two suspects, A and B, among everyone who could
 * have done it, and one piece of evidence (the killer had a kind of gun that A owns). It is built as the same kind
 * of graph as a suspect's tree and drawn by the same boxes, so the page shows how the real model works.
 */

export type DemoCase = 'a' | 'b' | 'others'

/** The demo's two inputs, and the cases whose evidence is switched off (it then counts as ×1). */
export interface Demo {
  people: number
  gunShare: number
  off?: readonly DemoCase[]
}

/** The demo's two inputs. Everything else in it is worked out from these. */
export const DEMO: Demo = { people: 1000, gunShare: 1 / 100 }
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
  all: string
  allNote: string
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
    ...(d.off?.includes(k) && { off: true }),
    fold: true,
    inputs: [
      { id: `evidence/${k}/if`, title: w.evidenceIf(w.name[k]), value: evidenceIf(k, d), unit: 'probability' },
      { id: `evidence/${k}/else`, title: w.evidenceIf(w.someoneElse), value: d.gunShare, unit: 'probability' },
    ],
  }
}

/** A case's weight: its start (p) times its evidence (F). The same node in every case's graph. */
function weight(k: DemoCase, w: DemoWords, d = DEMO, open = false): GraphNode<string> {
  return {
    id: `weight/${k}`,
    key: k,
    title: w.weight(w.name[k]),
    unit: 'weight',
    op: 'product',
    fold: !open,
    inputs: [
      { ...start(k, w, d), symbol: 'p' },
      { ...evidence(k, w, d), symbol: 'F' },
    ],
  }
}

/** All cases together: every case's weight added up. */
function all(w: DemoWords, d = DEMO): GraphNode<string> {
  return { id: 'all', symbol: 'T', title: w.all, description: w.allNote, unit: 'weight', op: 'sum', fold: true, inputs: DEMO_CASES.map((x) => weight(x, w, d)) }
}

/**
 * The probability of one case, by Bayes' rule, built as a suspect's tab builds it (bayesRule): its weight (start
 * times evidence) over all cases' weight together.
 */
export function demoGraph(k: DemoCase, w: DemoWords, d = DEMO): GraphNode<string> {
  return bayesRule(`demo/${k}`, { title: w.probability(w.name[k]), note: w.bayes }, weight(k, w, d, true), all(w, d))
}
/** Every case's probability in the demo, each worked out by its own graph. They add up to 1. */
export function demoProbabilities(w: DemoWords, d = DEMO): Record<DemoCase, number> {
  return Object.fromEntries(DEMO_CASES.map((k) => [k, must(evaluateGraph(demoGraph(k, w, d)))])) as Record<DemoCase, number>
}
