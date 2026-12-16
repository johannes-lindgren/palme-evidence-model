import { describe, expect, it } from 'vitest'
import type { CalcTree, Chain } from '@repo/calc'
import { modelTrees } from './ast'
import { evidenceNamed, evidenceUse, PRIOR } from './evidenceUse'
import type { EvidenceItem, Hypothesis } from './types'

/**
 * Whether a piece of evidence is counted, read off a small model's calculations: nothing but the calculations decides
 * it, so a piece moves between "counted" and "not counted" exactly when the calculations change.
 */

const fixed = (x: number): Chain<string> => ({ steps: [{ op: 'start', title: String(x), value: x, unit: 'probability' }] })
const item = (id: string): EvidenceItem => ({ id, short: id, title: id, description: '', formula: '', comment: '', appliesTo: 'shared', overlaps: [], sources: [], inputs: [] })
const hypotheses: Hypothesis[] = [
  { id: 'a', name: 'A', short: 'A', branch: 'x' },
  { id: 'b', name: 'B', short: 'B', branch: 'x' },
  { id: 'c', name: 'C', short: 'C', branch: 'y' },
]
const branches = [
  { id: 'x', name: 'X' },
  { id: 'y', name: 'Y' },
]

/** A count the starts build on: the pool is counted in it, and its first step has a name others can use. */
const people: CalcTree<string> = {
  id: 'people',
  title: 'People',
  steps: [
    { op: 'start', id: 'within_reach', title: 'Within reach', value: 1000, unit: 'people' },
    { op: 'times', title: 'Male', by: 0.5, countedHere: ['pool'] },
  ],
}
/** A calculation drawn for the reader only: the result does not use it, so what it carries is not counted by it. */
const shown: CalcTree<string> = {
  id: 'shown',
  title: 'Shown only',
  steps: [
    { op: 'start', title: 'A factor that is only drawn', value: 0.5, unit: 'probability', evidence: 'drawn_factor' },
    { op: 'times', title: 'A number that is only drawn', by: 2, countedHere: ['drawn_inside'] },
  ],
}

const start = (h: string): Chain<string> => {
  // One of the people; a reason for being one of them is a line in the box that links to its evidence.
  if (h === 'a') return { steps: [{ op: 'start', title: 'People', value: { ref: 'people' }, unit: 'people' }, { op: 'reciprocal', title: 'One of them', unit: 'probability', lines: [{ text: 'Why he is one of them', link: 'a_was_there' }] }] }
  // Built on a named step of the count, not on the count itself.
  if (h === 'b') return { steps: [{ op: 'start', title: 'Within reach', value: { ref: 'within_reach' }, unit: 'people' }, { op: 'reciprocal', title: 'One of them', unit: 'probability' }] }
  return fixed(0.5)
}
const likelihood = (i: string, h: string) => ({
  parts: [],
  // Having no tool of his own is counted inside the tool evidence, for b only.
  chain: i === 'tool' && h === 'b' ? { steps: [{ op: 'start' as const, title: 'Got hold of one', value: 0.1, unit: 'probability', countedHere: ['b_no_tool'] }] } : fixed(0.5),
})
const build = (counted: string[], shared: CalcTree<string>[] = [people, shown]) => {
  const trees = modelTrees({ hypotheses, branches, items: ['tool', 'alibi'].map(item), counted, reference: 'c', shared: shared as never, start: start as never, likelihood: likelihood as never })
  return { trees, hypotheses, counted }
}

describe('evidenceUse', () => {
  const use = evidenceUse(build(['tool', 'alibi']))

  it('a piece with a likelihood of its own is a factor', () => {
    expect(use.tool).toMatchObject({ factor: true, within: [] })
    expect(use.alibi).toMatchObject({ factor: true, within: [] })
  })

  it('a piece counted in a count the starts build on is counted in the starting probability', () => {
    expect(use.pool).toEqual({ factor: false, within: [PRIOR], at: ['people'] })
  })

  it('a box that names a piece as its reason counts it there', () => {
    expect(use.a_was_there).toEqual({ factor: false, within: [PRIOR], at: ['prior:a'] })
  })

  it('a piece counted inside another piece’s likelihood is counted in that piece', () => {
    expect(use.b_no_tool).toEqual({ factor: false, within: ['tool'], at: ['likelihood:tool:b'] })
  })

  it('a calculation the result does not use counts nothing, whatever it carries', () => {
    expect(use.drawn_factor).toBeUndefined()
    expect(use.drawn_inside).toBeUndefined()
    expect([...evidenceNamed(build(['tool', 'alibi']).trees)].sort()).toEqual(['a_was_there', 'alibi', 'b_no_tool', 'drawn_factor', 'drawn_inside', 'pool', 'tool'])
  })

  it('a piece nothing carries is not there: not counted', () => {
    expect(use.motive).toBeUndefined()
  })

  it('follows the calculations: take a likelihood away, and the piece and what was counted inside it are no longer counted', () => {
    const without = evidenceUse(build(['alibi']))
    expect(without.tool).toBeUndefined()
    expect(without.b_no_tool).toBeUndefined()
    expect(without.alibi.factor).toBe(true)
  })

  it('follows a reference to a named step: a count used only through one of its steps still feeds the result', () => {
    // Only b's start uses the count, and only through its named first step.
    const onlyStep = evidenceUse({ ...build(['alibi']), trees: build(['alibi']).trees.filter((t) => t.id !== 'prior:a').concat([{ ...fixed(0.25), id: 'prior:a', title: 'A' } as never]) })
    expect(onlyStep.pool).toEqual({ factor: false, within: [PRIOR], at: ['people'] })
    expect(onlyStep.a_was_there).toBeUndefined()
  })
})
