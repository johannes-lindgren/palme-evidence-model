import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { evaluateTrees, type CalcTree } from '@palme/calc'
import { CalcTreeView, operation, type ViewContext } from './index'

const values = { reach: 100000, men: 0.5, alone: 0.28, k: 1, illegal: 10 }
const trees: CalcTree<string>[] = [
  {
    id: 'people',
    title: 'Possible perpetrators',
    description: 'Anyone within walking distance with no alibi.',
    steps: [
      { op: 'start', title: 'Within reach', value: { input: 'reach' }, unit: 'people' },
      { op: 'times', title: 'A man', line: 'Witnesses described a man.', by: { input: 'men' } },
      { op: 'times', title: 'No alibi', by: { input: 'alone' } },
    ],
  },
  {
    id: 'guns',
    title: 'Guns',
    steps: [
      {
        op: 'sum',
        title: 'Could have been the weapon',
        branches: [
          { title: 'Never tested', steps: [{ op: 'start', title: 'Untested', value: { input: 'k' }, unit: 'guns' }] },
          { title: 'Illegal', steps: [{ op: 'start', title: 'Illegal', value: { input: 'illegal' }, unit: 'guns' }] },
        ],
      },
    ],
  },
  {
    id: 'one',
    title: 'He is one of them',
    steps: [
      { op: 'start', title: 'Possible perpetrators', value: { ref: 'people' }, unit: 'people' },
      { op: 'reciprocal', title: 'He is one of them', lines: [{ label: 'Lived nearby', text: 'Hälsingegatan', link: 'a_lived_nearby' }], unit: 'probability' },
    ],
  },
]
const results = evaluateTrees(trees, values)
const ctx: ViewContext<string> = {
  label: (s) => s,
  format: (x, unit) => (unit === 'probability' ? `1 in ${Math.round(1 / x)}` : `${Math.round(x)} ${unit}`),
  inputs: (ids) => <span>inputs:{ids.join(',')}</span>,
  onOpen: () => {},
}
const html = (id: string) => renderToStaticMarkup(<CalcTreeView result={results[id]} ctx={ctx} />)
const order = (s: string, parts: string[]) => parts.map((p) => s.indexOf(p))

describe('CalcTreeView', () => {
  it('draws the title, description, each box, and the value after each box on the arrows, in order', () => {
    const s = html('people')
    const at = order(s, ['Possible perpetrators', 'Anyone within walking', 'Within reach', '100000 people', 'A man', 'Witnesses described a man.', '50000 people', 'No alibi', '14000 people'])
    expect(at.every((x) => x >= 0)).toBe(true)
    expect([...at].sort((a, b) => a - b)).toEqual(at)
  })

  it('shows each box’s inputs through the app’s callback', () => {
    expect(html('people')).toContain('inputs:reach')
    expect(html('people')).toContain('inputs:alone')
  })

  it('draws every branch with its own result, then the sum box and the total', () => {
    const s = html('guns')
    const at = order(s, ['Never tested', '1 guns', 'Illegal', '10 guns', 'Could have been the weapon', '11 guns'])
    expect(at.every((x) => x >= 0)).toBe(true)
    expect([...at].sort((a, b) => a - b)).toEqual(at)
  })

  it('draws an arrowhead between boxes and from every branch into the sum box, but none after the tree’s result', () => {
    const heads = (s: string) => (s.match(/M0,0 L14,0 L7,9 z/g) ?? []).length
    expect(heads(html('people'))).toBe(2)
    expect(heads(html('guns'))).toBe(2)
  })

  it('writes a probability with the app’s formatter and turns a labelled line with a link into a button', () => {
    const s = html('one')
    expect(s).toContain('14000 people')
    expect(s).toContain('1 in 14000')
    expect(s).toMatch(/<button[^>]*>Lived nearby<\/button>: Hälsingegatan/)
  })

  it('writes each step operation: nothing for a start or a sum, the operator and number otherwise', () => {
    const r = evaluateTrees(trees, values)
    const ctx: ViewContext<string> = { label: (l) => l, format: (x, unit) => (unit === 'probability' ? `%` : String(x)) }
    expect(r.people.steps.map((s) => operation(s, ctx))).toEqual([undefined, '× 0.5', '× 0.28'])
    expect(operation(r.guns.steps[0], ctx)).toBeUndefined()
  })
})
