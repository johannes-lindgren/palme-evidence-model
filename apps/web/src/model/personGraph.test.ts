import { describe, expect, it } from 'vitest'
import { canSwitch, evaluateChain, evaluateGraph, evaluateTrees, graphNodes, refsFrom } from '@repo/calc'
import { evaluate, valuesOf } from './bayes'
import { handoverModel as m } from './handover'
import { inputsUsed, personGraph, personGraphResult, personResult, plainWords } from './personGraph'

const result = evaluate(m, valuesOf(m))
const words = plainWords(m)
const suspects = [...new Set(m.hypotheses.map((h) => h.suspect ?? h.id))]
const caseOf = (s: string) => m.hypotheses.find((h) => (h.suspect ?? h.id) === s)!.id
const mine = (s: string) => m.hypotheses.filter((h) => (h.suspect ?? h.id) === s).map((h) => h.id)

describe('person graph', () => {
  it.each(suspects)('%s: the graph gives the same probability as the model', (s) => {
    const r = personGraphResult(m, result, caseOf(s), words)
    const expected = mine(s).reduce((a, h) => a + result.posterior[h], 0)
    expect(r.value).toBeCloseTo(expected, 12)
    // The doubt, from the graph too, keeps its digits.
    const doubt = Object.entries(result.posterior).reduce((a, [h, q]) => (mine(s).includes(h) ? a : a + q), 0)
    const { doubt: fromGraph } = personResult(m, result, caseOf(s))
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
      for (const x of offNodes) expect(x.value).toBe(1)
      expect(g.value, id).toBeCloseTo(
        mine(s).reduce((a, h) => a + without.posterior[h], 0),
        12,
      )
    }
  })

  it('counts shared evidence once: Andersson alone and hired add their starts, then one evidence', () => {
    const g = personGraph(m, 'andersson_alone', words)
    expect(g.op).toBe('share')
    // His weight first: his starts added up, times his evidence, each its own box.
    const weight = g.inputs![0]
    expect(weight.op).toBe('product')
    expect(weight.inputs?.[0].op).toBe('sum')
    expect(weight.inputs?.[0].inputs?.map((x) => x.id)).toEqual(['start:andersson_alone', 'start:andersson_hired'])
    for (const r of result.items) expect(r.likelihood.andersson_hired).toBe(r.likelihood.andersson_alone)
  })
})

describe('one number, one source', () => {
  it('every factor the app shows is the graph’s: start × evidence against the same reference', () => {
    for (const r of result.items) for (const h of m.hypotheses) expect(r.lr[h.id]).toBeCloseTo(r.likelihood[h.id] / r.likelihood[m.reference!], 12)
  })

  it('every starting probability equals the start chain its card draws', () => {
    const v = valuesOf(m)
    const facts = evaluateTrees(m.facts!.flatMap((s) => s.trees), v)
    for (const h of m.hypotheses) {
      const chain = m.start?.(h.id)
      if (!chain) continue
      expect(evaluateChain(chain, v, refsFrom(facts)).value, h.id).toBeCloseTo(result.prior[h.id], 12)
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
    expect(ids).toContain('start:andersson_hired')
    expect(ids).toContain('evidence:andersson_alone')
    expect(ids.some((id) => id.startsWith('others:') || id.startsWith('weight-of:'))).toBe(false)
  })

  it.each(['start:andersson_hired', 'start:andersson_alone', 'evidence:andersson_alone'])('%s off: the graph is what the identity put in by hand gives', (id) => {
    const off = personGraphResult(m, result, 'andersson_alone', words, new Set([id]))
    const op = switchable.find((x) => x.id === id)!.op
    const identity = op === 'sum' ? 0 : 1
    // By hand: the same graph with that node a plain value, the identity.
    const swap = (n: ReturnType<typeof personGraph>): ReturnType<typeof personGraph> =>
      n.id === id ? { id: n.id, value: identity } : { ...n, ...(n.inputs && { inputs: n.inputs.map(swap) }) }
    const hand = evaluateGraphOf(swap(personGraph(m, 'andersson_alone', words)))
    expect(off.value).toBeCloseTo(hand, 12)
    expect(off.value).not.toBeCloseTo(g.value, 6)
  })
})

const evaluateGraphOf = (n: ReturnType<typeof personGraph>) => evaluateGraph(n, refsFrom(result.trees)).value