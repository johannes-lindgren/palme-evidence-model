import { describe, expect, it } from 'vitest'
import { canSwitch, evaluateGraph, graphNodes, refsFrom, refsIn, must, type GraphResult } from '@repo/calc'
import { priorId, TOTAL_ID, weightId } from './ast'
import { evaluate, valuesOf } from './bayes'
import { handoverModel as m } from './handover'
import { personNumbers } from './numbers.test-helpers'
import { doubtOf, inputsUsed, personGraph, personGraphResult, plainWords, switchableBoxes } from './personGraph'

const result = evaluate(m, valuesOf(m))
const words = plainWords(m)
const suspects = [...new Set(m.hypotheses.map((h) => h.suspect ?? h.id))]
const caseOf = (s: string) => m.hypotheses.find((h) => (h.suspect ?? h.id) === s)!.id
const mine = (s: string) => m.hypotheses.filter((h) => (h.suspect ?? h.id) === s).map((h) => h.id)

describe('person graph', () => {
  it.each(suspects)('%s: the graph gives the same probability as the model', (s) => {
    const r = personGraphResult(m, result, caseOf(s), words)
    const expected = mine(s).reduce((a, h) => a + must(result.posterior[h]), 0)
    expect(must(r)).toBeCloseTo(expected, 12)
    // The doubt, from the graph too, keeps its digits.
    const doubt = Object.entries(result.posterior).reduce((a, [h, q]) => (mine(s).includes(h) ? a : a + must(q)), 0)
    const { doubt: fromGraph } = personNumbers(m, result, caseOf(s))
    expect(Math.abs(fromGraph - doubt) / Math.max(doubt, 1e-300)).toBeLessThan(1e-9)
  })

  it('names every input: each case of the model appears, and every piece of evidence for every case', () => {
    const missing: string[] = []
    for (const s of suspects) {
      const ids = new Set(graphNodes(personGraphResult(m, result, caseOf(s), words)).map((x) => x.node.id))
      for (const h of m.hypotheses) {
        if (!ids.has(`start:${h.id}`)) missing.push(`${s}: start:${h.id}`)
        // Andersson hired has exactly Andersson alone's likelihoods (checked below): his evidence is drawn once, as alone's.
        const stands = s === 'andersson' && h.id === 'andersson_hired' ? 'andersson_alone' : h.id
        for (const item of result.items) if (!ids.has(`likelihood:${item.id}:${stands}`)) missing.push(`${s}: likelihood:${item.id}:${h.id}`)
      }
    }
    expect(missing).toEqual([])
  })

  it.each(suspects)('%s: a piece switched off stays in the graph as ×1, and the graph equals the model without it', (s) => {
    const all = result.items.map((r) => r.id)
    for (const id of all) {
      const without = evaluate(m, valuesOf(m), new Set(all.filter((x) => x !== id)))
      const g = personGraphResult(m, result, caseOf(s), words, new Set([id]))
      const offNodes = graphNodes(g).filter((x) => x.node.off)
      expect(offNodes.length, id).toBeGreaterThan(0)
      for (const x of offNodes) expect(must(x)).toBe(1)
      expect(must(g), id).toBeCloseTo(
        mine(s).reduce((a, h) => a + must(without.posterior[h]), 0),
        12,
      )
    }
  })

  it('has one case for Andersson: he shot him, alone or in a plot with his gun', () => {
    expect(m.hypotheses.filter((h) => h.suspect === 'andersson').map((h) => h.id)).toEqual(['andersson_alone'])
    expect(personGraph(m, 'andersson_alone', words).op).toBe('ratio')
  })

  it('Bayes’ rule: every tab is its case’s weight over all cases together, the model’s own weight and total', () => {
    const r = evaluate(m, valuesOf(m))
    const totals = m.hypotheses.map((h) => personGraph(m, h.id, words).inputs![1])
    for (const h of m.hypotheses) {
      const g = personGraphResult(m, r, h.id, words)
      expect(g.node.op).toBe('ratio')
      const [w, all] = g.inputs
      expect([w.node.id, all.node.id]).toEqual([weightId(h.id), TOTAL_ID])
      expect([w.node.symbol, all.node.symbol]).toEqual(['w', 'T'])
      // His weight and all cases together are the model's own calculations, to the last digits.
      expect(must(w)).toBeCloseTo(must(r.product[h.id]), 14)
      expect(must(all)).toBeCloseTo(must(r.total), 14)
      // All cases together holds every case's weight, his own included, each the model's.
      expect(all.inputs.map((x) => x.node.id)).toEqual(m.hypotheses.map((x) => weightId(x.id)))
      for (const x of all.inputs) expect(must(x)).toBeCloseTo(must(r.product[x.node.key!]), 14)
      expect(must(g)).toBeCloseTo(must(r.posterior[h.id]), 14)
      expect(must(doubtOf(g, [h.id]))).toBeCloseTo(1 - must(r.posterior[h.id]), 12)
    }
    // The same total in every tab: only the top of the fraction is the tab's own.
    for (const t of totals) expect(t).toEqual(totals[0])
  })

  it('has no vector and no picking in any tab', () => {
    const ops = new Set(m.hypotheses.flatMap((h) => graphNodes(personGraphResult(m, result, h.id, words)).map((x) => x.node.op)))
    for (const op of ['vector', 'normalise', 'select'] as const) expect(ops.has(op)).toBe(false)
  })
})

describe('a tab draws the model, never a copy of it', () => {
  // A copy gives the same numbers as the model, so comparing numbers never finds one (it did not find the tab's own
  // Bayes' rule, nor its own evidence boxes). This compares what each box is.
  const trees = new Map(m.trees.map((t) => [t.id, t]))
  /** What a drawn box reads: each input by the calculation it names, or by its own id. */
  const reads = (x: GraphResult<string>) => new Set(x.inputs.map((i) => i.node.ref ?? i.node.id))
  const copies = (off: string[]) => {
    const r = evaluate(m, valuesOf(m), new Set(m.counted.filter((id) => !off.includes(id))))
    const found: string[] = []
    for (const h of m.hypotheses)
      for (const x of graphNodes(personGraphResult(m, r, h.id, words))) {
        if (!x.node.op) continue
        const t = trees.get(x.node.id)
        const own = r.trees[x.node.id]
        if (!t || !own) found.push(`${h.id}: ${x.node.id} is not a calculation of the model`)
        else if ([...reads(x)].sort().join() !== [...refsIn(t)].sort().join()) found.push(`${h.id}: ${x.node.id} reads ${[...reads(x)].join(', ')}, the model's reads ${[...refsIn(t)].join(', ')}`)
        // A box switched off counts as ×1 where it is used (that is tested above); the model's own value is unchanged.
        else if (!x.node.off && Math.abs(must(x) - must(own)) > 1e-12 * Math.abs(must(own))) found.push(`${h.id}: ${x.node.id} is ${must(x)}, the model's is ${must(own)}`)
      }
    return [...new Set(found)]
  }

  it('every box with an operator in every tab is one of the model’s own calculations: the same id, the same inputs, the same value', () => {
    expect(copies([])).toEqual([])
  })

  it('so it stays with a piece of evidence switched off', () => {
    expect(copies(['a_suicide'])).toEqual([])
  })
})

describe('one number, one source', () => {
  it('every factor the app shows is the graph’s: start × evidence against the same reference', () => {
    for (const r of result.items) for (const h of m.hypotheses) expect(must(r.lr[h.id])).toBeCloseTo(must(r.likelihood[h.id]) / must(r.likelihood[m.reference!]), 12)
  })

  it('every starting probability is the model’s own calculation of it, which is what its box draws', () => {
    for (const h of m.hypotheses) expect(must(result.trees[priorId(h.id)]), h.id).toBeCloseTo(must(result.prior[h.id]), 12)
  })
})

describe('inputs a person depends on', () => {
  it('finds the inputs that move his probability, and only those', () => {
    const v = valuesOf(m)
    const on = new Set(m.counted)
    const used = inputsUsed(m, v, on, 'andersson_alone').map((i) => i.id)
    expect(used).toContain('people_within_reach')
    expect(used).toContain('suicide_if_guilty')
    // Some inputs (e.g. Pettersson's coat) never reach him.
    expect(used.length).toBeLessThan(m.inputs.length)
    expect(inputsUsed(m, v, on, 'pettersson_alone').map((i) => i.id)).toContain('pettersson_age')
  })
})

describe('switching a box of the graph off', () => {
  const g = personGraphResult(m, result, 'andersson_alone', words)
  const switchable = graphNodes(g).flatMap((x) => x.inputs.filter((_, n) => canSwitch(x.node.op, n)).map((c) => ({ id: c.node.id, op: x.node.op! })))

  it('offers a switch on every input of a sum or a product, and the divisor of a ratio; none into a share', () => {
    const ids = switchable.map((x) => x.id)
    expect(ids).toContain('start:andersson_alone')
    expect(ids).toContain('evidence:andersson_alone')
    expect(ids).toContain(TOTAL_ID)
  })

  it('gives a box used in several places one switch, only where every place has an identity: no case’s weight has one', () => {
    const boxes = switchableBoxes(m, words)
    expect(boxes.has(TOTAL_ID)).toBe(true)
    expect(boxes.has('start:andersson_alone')).toBe(true)
    // A case's weight is in all cases together (Σ) and on top of its own case's fraction (no identity there).
    for (const h of m.hypotheses) expect(boxes.has(weightId(h.id)), h.id).toBe(false)
  })

  it.each(['start:andersson_alone', 'evidence:andersson_alone'])('%s off: the graph is what the identity put in by hand gives', (id) => {
    const off = personGraphResult(m, result, 'andersson_alone', words, new Set([id]))
    const op = switchable.find((x) => x.id === id)!.op
    const identity = op === 'sum' ? 0 : 1
    // By hand: the same graph with that node a plain value, the identity.
    const swap = (n: ReturnType<typeof personGraph>): ReturnType<typeof personGraph> =>
      n.id === id ? { id: n.id, value: identity } : { ...n, ...(n.inputs && { inputs: n.inputs.map(swap) }) }
    const hand = evaluateGraphOf(swap(personGraph(m, 'andersson_alone', words)))
    expect(must(off)).toBeCloseTo(hand, 12)
    expect(must(off)).not.toBeCloseTo(must(g), 6)
  })
})

const evaluateGraphOf = (n: ReturnType<typeof personGraph>) => must(evaluateGraph(n, refsFrom(result.trees)))