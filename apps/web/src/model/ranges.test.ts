import { describe, expect, it } from 'vitest'
import { inRange, resultOf, type Result } from '@repo/calc'
import { RANGES } from '../data/ranges'
import { evaluate, modelResults, rangesOf, valuesOf } from './bayes'
import { handoverModel as m } from './handover'
import { personResult } from './personGraph'
import type { Values } from './types'

/**
 * Whatever is typed into a parameter, the model answers with numbers or with errors in their places: it never throws,
 * and never shows a number that is none (NaN, ∞) or a probability outside 0 to 1.
 */
const v = valuesOf(m)
const ranges = rangesOf(m)
const SUSPECTS = ['andersson_alone', 'engstrom_alone', 'pettersson_alone']

/** Every result the app shows for these values. */
const everything = (values: Values): [string, Result, string?][] => {
  const r = evaluate(m, values)
  return [
    ...Object.entries(modelResults(m, values)).map(([id, t]): [string, Result, string] => [id, resultOf(t), t.unit]),
    ...SUSPECTS.flatMap((h): [string, Result, string][] => {
      const { p, doubt } = personResult(m, r, h)
      return [[`${h}: probability`, p, 'probability'], [`${h}: doubt`, doubt, 'probability']]
    }),
  ]
}
const badNumbers = (values: Values) =>
  everything(values).flatMap(([id, r, unit]) => (r.ok && (!Number.isFinite(r.value) || (unit === 'probability' && (r.value < -1e-9 || r.value > 1 + 1e-9))) ? [`${id} = ${r.value}`] : []))

describe('what each parameter can be', () => {
  it('is declared for every parameter, and for nothing else; its own value is inside', () => {
    expect(Object.keys(RANGES).sort()).toEqual(m.inputs.map((i) => i.id).sort())
    for (const [id, range] of Object.entries(ranges)) if (Number.isFinite(v[id])) expect(inRange(v[id], range), id).toBe(true)
  })

  it('at today’s values the only thing without a value is a height not known yet', () => {
    expect(everything(v).filter(([, r]) => !r.ok).map(([id, r]) => [id, r])).toEqual([['height:pettersson:suspect_height', { ok: false, error: { kind: 'missing', input: 'pettersson_height_cm' } }]])
  })
})

describe('every parameter at its extremes', () => {
  it.each(Object.keys(ranges))('%s', (id) => {
    const { min = -1e9, max = 1e9 } = ranges[id]
    for (const x of [min, max, 0, 1, 1e-12, 1e-6, 1e12, 1e300, -1, -5, NaN]) expect(badNumbers({ ...v, [id]: x }), `${id} = ${x}`).toEqual([])
  })

  it('outside its range, it is an error in what depends on it and in nothing else', () => {
    const off = modelResults(m, { ...v, engstrom_age: -5 })
    expect(off['likelihood:age:engstrom_alone']).toMatchObject({ ok: false, error: { kind: 'outOfRange', input: 'engstrom_age', value: -5 } })
    expect(resultOf(off['likelihood:age:andersson_alone'])).toEqual(resultOf(modelResults(m, v)['likelihood:age:andersson_alone']))
    expect(resultOf(off['people'])).toEqual(resultOf(modelResults(m, v)['people']))
  })

  it('an error goes when its evidence is switched off: it then counts as 1', () => {
    const values = { ...v, engstrom_age: -5 }
    const r = evaluate(m, values)
    expect(personResult(m, r, 'andersson_alone').p.ok).toBe(false)
    expect(personResult(m, r, 'andersson_alone', new Set(['age'])).p.ok).toBe(true)
    expect(personResult(m, r, 'andersson_alone', new Set(['age']))).toEqual(personResult(m, evaluate(m, v), 'andersson_alone', new Set(['age'])))
  })

  it('a chance of 0 for what he did makes him impossible, not an error', () => {
    expect(personResult(m, evaluate(m, { ...v, suicide_if_guilty: 0 }), 'andersson_alone')).toEqual({ p: { ok: true, value: 0 }, doubt: expect.objectContaining({ ok: true }) })
  })
})
