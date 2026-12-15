import { describe, expect, it } from 'vitest'
import { evaluateTrees, offKey, refsIn, resolve, totalOf, type CalcTree, type ChainResult, type Operand, type Step, must, resultOf } from '@repo/calc'
import { modelResults, valuesOf } from './bayes'
import { numbersOf } from './numbers.test-helpers'
import { handoverModel as m } from './handover'

/**
 * The model's named calculations: a dictionary of trees (and named steps in them) that others use by id. Every id
 * means one thing, every use finds it, each is worked out once, and saved and loaded it stays a reference.
 */

const v = valuesOf(m)
const results = modelResults(m, v)

/** Ids of the named steps of a chain, at any depth. */
function stepIds(steps: Step<unknown>[], into: string[] = []): string[] {
  for (const s of steps) {
    if (s.id) into.push(s.id)
    if ('branches' in s) for (const b of s.branches) stepIds(b.steps, into)
    if (s.op === 'average' && s.of) stepIds(s.of.steps, into)
  }
  return into
}

/** Every parameter a chain reads, at any depth. */
function inputsRead(steps: Step<unknown>[], into = new Set<string>()): Set<string> {
  const add = (o: Operand) => {
    if (typeof o === 'object' && 'input' in o) into.add(o.input)
  }
  for (const s of steps) {
    if (s.op === 'start') add(s.value)
    else if (s.op === 'normal') [s.centre, s.sd].forEach(add)
    else if (s.op === 'beta') [s.count, totalOf(s.count)].forEach((id) => into.add(id))
    else if (s.op === 'ifUnknown') s.inputs.forEach((id) => into.add(id))
    else if ('by' in s) add(s.by)
    if ('branches' in s) for (const b of s.branches) inputsRead(b.steps, into)
    if (s.op === 'average' && s.of) inputsRead(s.of.steps, into)
  }
  return into
}

const trees = m.trees as CalcTree<unknown>[]
const names = [...trees.map((t) => t.id), ...trees.flatMap((t) => stepIds(t.steps))]

describe('the dictionary of named calculations', () => {
  it('names each calculation once', () => {
    expect(names.filter((id, n) => names.indexOf(id) !== n)).toEqual([])
  })

  it('has no dangling reference: every id used is defined', () => {
    const known = new Set(names)
    const dangling = trees.flatMap((t) => [...refsIn(t)].filter((id) => !known.has(id)).map((id) => `${t.id} → ${id}`))
    expect(dangling).toEqual([])
  })

  it('reads only parameters the model has', () => {
    const known = new Set(Object.keys(v))
    const unknown = trees.flatMap((t) => [...inputsRead(t.steps)].filter((id) => !known.has(id)).map((id) => `${t.id} reads ${id}`))
    expect(unknown).toEqual([])
  })

  it('works each tree out once: every use of it is the same worked-out result, so the same value everywhere', () => {
    let uses = 0
    const walk = (c: ChainResult<unknown>) => {
      for (const s of c.steps) {
        for (const r of [s.ref, s.parts?.centre.ref, s.parts?.sd.ref]) {
          const id = r?.result?.chain.id
          if (id && results[id]) {
            uses++
            expect(r!.result, id).toBe(results[id])
          }
        }
        for (const b of s.branches ?? []) walk(b)
        if (s.inner) walk(s.inner)
      }
    }
    Object.values(results).forEach(walk)
    // The shared counts are used many times over: by the cases, the evidence and each other.
    expect(uses).toBeGreaterThan(20)
  })

  it('refuses a loop: a calculation that uses itself, through others', () => {
    const a = trees.find((t) => t.id === 'people')!
    const loop: CalcTree<unknown> = { ...a, steps: [...a.steps, { op: 'times', title: 'loop', by: { ref: 'competing_guns' } }] }
    expect(() => evaluateTrees(trees.map((t) => (t.id === 'people' ? loop : t)), v)).toThrow(/loop/)
  })

  it('saved and loaded, keeps references as references: no tree is copied into another', () => {
    const loaded = JSON.parse(JSON.stringify(trees)) as CalcTree<unknown>[]
    expect(loaded.map((t) => [t.id, [...refsIn(t)].sort()])).toEqual(trees.map((t) => [t.id, [...refsIn(t)].sort()]))
    // Each tree's own steps appear once in the saved model.
    const json = JSON.stringify(trees)
    for (const t of trees.filter((t) => t.title)) expect(json.split(`"id":"${t.id}"`).length - 1, t.id).toBe(1)
  })

  it('a switched-off piece of evidence is the same switch wherever it is used', () => {
    const off = numbersOf(m, { ...v, [offKey('a_untested_gun')]: 1 }, new Set(m.counted.filter((i) => i !== 'a_untested_gun')))
    const on = numbersOf(m, v)
    expect(off.posterior.andersson_alone).not.toBe(on.posterior.andersson_alone)
    // The gun tree, which uses the same evidence step, counts every gun as equal while it is off.
    const gun = (x: Record<string, number>) => must(modelResults(m, x).gun_with_holdout)
    expect(gun({ ...v, [offKey('a_untested_gun')]: 1 })).not.toBe(gun(v))
  })
})

describe('resolved into boxes, the real model', () => {
  const label = (l: unknown) => (typeof l === 'string' ? l : (l as { en: string }).en)
  const all = Object.entries(results).map(([id, r]) => [id, resolve(r, label)] as const)

  it('resolves every calculation of the model', () => {
    expect(all.length).toBe(Object.keys(results).length)
    expect(all.length).toBeGreaterThan(50)
  })

  it('gives each box the value of the calculation it stands for, and every arrow a box to come from', () => {
    for (const [id, res] of all) {
      expect(res.boxes[res.root].value, id).toEqual(resultOf(results[id]))
      for (const box of Object.values(res.boxes)) {
        if (results[box.id]) expect(box.value, `${id}: ${box.id}`).toEqual(resultOf(results[box.id]))
        for (const k of box.inputs.filter((k) => k.startsWith('ref:'))) expect(res.boxes[k.slice(4)], `${id}: ${box.id} ← ${k}`).toBeDefined()
      }
    }
  })

  it('draws a shared calculation the same wherever it is used: one box, the same title, value and inputs', () => {
    const uses = all.filter(([, res]) => res.root !== 'people' && res.boxes.people)
    expect(uses.length).toBeGreaterThan(10)
    const own = resolve(results.people, label).boxes.people
    for (const [id, res] of uses) {
      const { reused, ...box } = res.boxes.people
      expect(reused, id).toBe(true)
      expect(box, id).toEqual(own)
    }
  })

  it('is plain data: every resolved calculation survives a JSON round trip (a value not known yet, such as a height with no source, is saved as null)', () => {
    // The same data with every value not known written as null, built without JSON: the round trip must change nothing else.
    const known = (x: unknown): unknown =>
      typeof x === 'number' && !Number.isFinite(x) ? null : Array.isArray(x) ? x.map(known) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).filter(([, v]) => v !== undefined).map(([k, v]) => [k, known(v)])) : x
    for (const [id, res] of all) expect(JSON.parse(JSON.stringify(res)), id).toEqual(known(res))
  })
})
