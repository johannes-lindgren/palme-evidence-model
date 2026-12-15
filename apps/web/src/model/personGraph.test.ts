import { describe, expect, it } from 'vitest'
import { canSwitch, evaluateChain, evaluateGraph, evaluateTrees, graphNodes, refsFrom, must } from '@repo/calc'
import { evaluate, valuesOf } from './bayes'
import { handoverModel as m } from './handover'
import { personNumbers } from './numbers.test-helpers'
import { doubtOf, everyCase, inputsUsed, personGraph, personGraphResult, plainWords } from './personGraph'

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
    expect(personGraph(m, 'andersson_alone', words).op).toBe('select')
  })

  it('Bayes as a vector: every tab picks its case out of the same normalised weights, which match the model and add up to 1', () => {
    const r = evaluate(m, valuesOf(m))
    const all = evaluateGraph(everyCase(m, words), refsFrom(r.trees))
    expect(all.node.op).toBe('normalise')
    const shares = Object.fromEntries(all.entries!.map((x) => [x.key, x.value]))
    expect(Object.keys(shares).sort()).toEqual(m.hypotheses.map((h) => h.id).sort())
    expect(must(all)).toBeCloseTo(1, 12)
    for (const h of m.hypotheses) {
      // The same as the model's own Bayes' rule (the posterior calculations), to the last digits.
      expect(shares[h.id]).toBeCloseTo(must(r.posterior[h.id]), 14)
      const g = personGraphResult(m, r, h.id, words)
      expect(g.node.op).toBe('select')
      expect(g.inputs[0].node.op).toBe('normalise')
      // The tab's vector, his weight drawn apart: entry for entry the shared one.
      for (const e of g.inputs[0].entries!) expect(e.value).toBeCloseTo(shares[e.key], 14)
      expect(must(g)).toBeCloseTo(must(r.posterior[h.id]), 14)
      expect(must(doubtOf(g))).toBeCloseTo(1 - must(r.posterior[h.id]), 12)
    }
  })
})

describe('one number, one source', () => {
  it('every factor the app shows is the graph’s: start × evidence against the same reference', () => {
    for (const r of result.items) for (const h of m.hypotheses) expect(must(r.lr[h.id])).toBeCloseTo(must(r.likelihood[h.id]) / must(r.likelihood[m.reference!]), 12)
  })

  it('every starting probability equals the start chain its card draws', () => {
    const v = valuesOf(m)
    const facts = evaluateTrees(m.facts!.flatMap((s) => s.trees), v)
    for (const h of m.hypotheses) {
      const chain = m.start?.(h.id)
      if (!chain) continue
      expect(must(evaluateChain(chain, v, refsFrom(facts))), h.id).toBeCloseTo(must(result.prior[h.id]), 12)
    }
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
    expect(ids.some((id) => id.startsWith('others:') || id.startsWith('weight-of:'))).toBe(false)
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