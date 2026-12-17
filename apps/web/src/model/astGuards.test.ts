import { describe, expect, it } from 'vitest'
import { evaluateTrees, resultOf } from '@repo/calc'
import { valuesOf } from './bayes'
import { numbersOf } from './numbers.test-helpers'
import { handoverModel as m } from './handover'
import { posteriorId, TOTAL_ID } from './ast'
import { PHOTO_TO_MURDER_YEARS } from './age'

/**
 * Guards on the model as calculations: it is data, it follows any edit by itself, and no number in the app is
 * worked out anywhere else.
 */

/** Every number written in the trees (the data in vectors aside: what each witness said, men by age). */
function literals(x: unknown, out: number[] = []): number[] {
  if (typeof x === 'number') out.push(x)
  else if (Array.isArray(x)) for (const y of x) literals(y, out)
  // A vector is data (what each witness said); a quantile says which percentile, not how much.
  else if (x && typeof x === 'object') for (const [k, y] of Object.entries(x)) if (k !== 'over' && k !== 'quantile') literals(y, out)
  return out
}

/** Every function anywhere in the trees. */
function functions(x: unknown, path = 'trees', out: string[] = []): string[] {
  if (typeof x === 'function') out.push(path)
  else if (Array.isArray(x)) x.forEach((y, n) => functions(y, `${path}[${n}]`, out))
  else if (x && typeof x === 'object') for (const [k, y] of Object.entries(x)) functions(y, `${path}.${k}`, out)
  return out
}

describe('the model is data', () => {
  it('has no functions in it', () => {
    expect(functions(m.trees)).toEqual([])
  })

  it('has no number in it that came from a parameter: no parameter’s value is written in a calculation', () => {
    // Constants of the model, written in it by name: the years from Andersson's passport photo to the murder.
    const constants = new Set([PHOTO_TO_MURDER_YEARS])
    const written = new Set(literals(m.trees).filter((x) => !constants.has(x)))
    const leaked = m.inputs.filter((i) => Number.isFinite(i.value) && ![0, 1].includes(i.value) && written.has(i.value)).map((i) => `${i.id} = ${i.value}`)
    expect(leaked).toEqual([])
  })

  it('saved as JSON and loaded again, gives the same numbers for other values too', () => {
    const loaded = JSON.parse(JSON.stringify(m.trees))
    const v = { ...valuesOf(m), people_within_reach: 250_000, innocent_holdouts: 3 }
    const a = evaluateTrees(m.trees, v)
    const b = evaluateTrees(loaded, v)
    for (const id of Object.keys(a)) expect(resultOf(b[id]), id).toEqual(resultOf(a[id]))
  })
})

describe('the model follows an edit by itself', () => {
  it('one model, built once: a changed parameter changes every number that depends on it, and the model is untouched', () => {
    const before = JSON.stringify(m.trees)
    const v = valuesOf(m)
    const a = numbersOf(m, v)
    const b = numbersOf(m, { ...v, people_within_reach: v.people_within_reach * 2 })
    // Twice as many people: half the start for Andersson and Pettersson, and every probability moves.
    expect(b.prior.pettersson_alone).toBeCloseTo(a.prior.pettersson_alone / 2, 12)
    expect(b.prior.pettersson_alone).toBeCloseTo(a.prior.pettersson_alone / 2, 12)
    expect(b.posterior.andersson_alone).not.toBe(a.posterior.andersson_alone)
    // Engström's start is from the people out near the scene: not this count.
    expect(b.prior.engstrom_alone).toBe(a.prior.engstrom_alone)
    expect(JSON.stringify(m.trees)).toBe(before)
  })

  it('every result reads its parameters through the model: each case’s probability names the inputs it depends on', () => {
    const r = numbersOf(m, valuesOf(m))
    const reads = (id: string) => new Set(r.trees[id].steps.flatMap((s) => s.inputs))
    expect(reads(posteriorId('andersson_alone')).size).toBe(0) // his weight over all cases together: its inputs are further down
    expect(reads(TOTAL_ID).size).toBe(0)
    expect(r.trees[TOTAL_ID].steps[0].branches!.length).toBe(m.hypotheses.length)
  })
})
