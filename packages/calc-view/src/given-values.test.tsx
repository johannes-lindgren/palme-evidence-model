// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { evaluateTrees, type CalcTree, type Vector } from '@repo/calc'
import { CalcTreeView, type ViewContext } from './index'

/**
 * A value that is given, a parameter or a list of data, is a box like any other value: it stands above the operation
 * that reads it, with its value on the arrow into it. It is where the arrows end, so it is where its number is typed
 * in. The operation's own card holds no numbers. Only a box that is nothing but a given value holds it itself.
 */

afterEach(cleanup)

const said: Vector<string> = { id: 'said', title: 'What each witness said', unit: 'years', entries: [{ value: 30 }, { value: 40 }] }
const trees: CalcTree<string>[] = [
  {
    id: 'people',
    title: 'Possible perpetrators',
    steps: [
      { op: 'start', title: 'Within reach', value: { input: 'reach' }, unit: 'people' },
      { op: 'times', title: 'A man', by: { input: 'men' } },
    ],
  },
  { id: 'reach', title: 'People within reach', steps: [{ op: 'start', title: 'Within reach', value: { input: 'reach' }, unit: 'people' }] },
  {
    id: 'age',
    title: 'The age they saw',
    steps: [
      { op: 'average', title: 'The average of what they said', unit: 'years', over: said },
      { op: 'times', title: 'Corrected', by: { input: 'bias' } },
    ],
  },
  {
    id: 'one',
    title: 'He is one of them',
    steps: [
      { op: 'start', title: 'Possible perpetrators', value: { ref: 'people' }, unit: 'people' },
      { op: 'times', title: 'With no alibi', by: { input: 'alone' } },
    ],
  },
]
const results = evaluateTrees(trees, { reach: 100000, men: 0.5, bias: 1.1, alone: 0.28 })
const ctx: ViewContext<string> = {
  label: (s) => s,
  format: (x, unit) => `${x}${unit && ` ${unit}`}`,
  inputs: (ids) => <span>type:{ids.join(',')}</span>,
  vector: (v) => <span>list:{v.id}</span>,
  folds: { open: ['people'] },
}
const draw = (id: string) => render(<CalcTreeView result={results[id]} ctx={ctx} />)
const box = (key: string) => document.querySelector(`[data-node="${key}"]`)
const boxes = () => [...document.querySelectorAll('[data-node]')].map((e) => e.getAttribute('data-node'))

describe('a value that is given', () => {
  it('is a box above the operation that reads it, one per parameter, and the operation holds none', () => {
    draw('people')
    expect(boxes()).toEqual(['people/input:reach', 'people/input:men', 'people'])
    for (const id of ['reach', 'men']) {
      const given = box(`people/input:${id}`)!
      expect(given.getAttribute('data-calc-node')).toBe('value')
      expect(given.getAttribute('data-inputs')).toBe('none')
      expect(given.textContent).toBe(`type:${id}`)
    }
    expect(box('people')!.getAttribute('data-inputs')).toBe('above')
    expect(box('people')!.textContent).not.toContain('type:')
  })

  it('has its value on the arrow into the operation', () => {
    draw('people')
    const fork = document.querySelector('[data-fork]')!
    expect(fork.textContent).toContain('100000')
    expect(fork.textContent).toContain('0.5')
  })

  it('is held by the box itself when the box is nothing but that value', () => {
    draw('reach')
    expect(boxes()).toEqual(['reach'])
    expect(box('reach')!.getAttribute('data-inputs')).toBe('none')
    expect(box('reach')!.textContent).toContain('type:reach')
  })

  it('is a box too when it is a list of data', () => {
    draw('age')
    expect(boxes()).toContain('age/vector:said')
    expect(box('age/vector:said')!.textContent).toBe('list:said')
    expect(boxes()).toContain('age/input:bias')
    expect(box('age')!.textContent).not.toContain('list:')
  })

  it('stands beside the boxes of the calculations the operation uses', () => {
    draw('one')
    expect(boxes()).toEqual(['one/people/input:reach', 'one/people/input:men', 'one/people', 'one/input:alone', 'one'])
  })
})
