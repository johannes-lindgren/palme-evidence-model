// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { evaluateGraph, evaluateTrees, refsFrom, type CalcTree, type GraphNode } from '@repo/calc'
import { chainNode, graphBlock, GraphOpChip, type GraphViewContext, type ViewContext } from './index'

/**
 * A leaf of a graph that names a calculation is not where the arrows end: it is drawn as that calculation, under the
 * leaf's own name, with the calculation's boxes above it. Only a value that is given ends an arrow.
 */

afterEach(cleanup)

const trees: CalcTree<string>[] = [
  {
    id: 'people',
    title: 'Possible perpetrators',
    steps: [
      { op: 'start', title: 'Within reach', value: { input: 'reach' }, unit: 'people' },
      { op: 'times', title: 'A man', by: { input: 'men' } },
    ],
  },
  {
    id: 'one',
    title: 'He is one of them',
    steps: [
      { op: 'start', title: 'Possible perpetrators', value: { ref: 'people' }, unit: 'people' },
      { op: 'reciprocal', title: 'He is one of them', unit: 'probability' },
    ],
  },
  // A calculation that is one given number.
  { id: 'fixed', title: 'A given male', steps: [{ op: 'start', title: 'A given male: the average', value: 1, unit: 'likelihood' }] },
]
const results = evaluateTrees(trees, { reach: 100000, men: 0.5 })
const vctx: ViewContext<string> = {
  label: (s) => s,
  format: (x, unit) => `${x} ${unit}`,
  inputs: (ids) => <span>inputs:{ids.join(',')}</span>,
  toggleLabel: (open) => (open ? 'Hide the inputs' : 'Show the inputs'),
  displayLabel: (f) => (f ? 'Hide the formula' : 'Show the formula'),
}
const graph: GraphNode<string> = {
  id: 'weight',
  title: 'His weight',
  op: 'product',
  inputs: [
    { id: 'start', title: 'His starting probability', ref: 'one' },
    { id: 'pool', title: 'The people it could have been', ref: 'people' },
    { id: 'same', title: 'If it was a given male', ref: 'fixed' },
    { id: 'given', title: 'A number given in the graph', value: 2 },
  ],
}
const gctx: GraphViewContext<string> = {
  label: (s) => s,
  format: (r) => (r.ok ? String(r.value) : 'none'),
  chip: (op) => <GraphOpChip op={op} />,
  toggleLabel: (open) => (open ? 'Hide the inputs' : 'Show the inputs'),
  displayLabel: (f) => (f ? 'Hide the formula' : 'Show the formula'),
  calc: (ref, key) => results[ref] && chainNode(results[ref], vctx, key),
}
const drawn = (ctx: GraphViewContext<string>) => render(<>{graphBlock(evaluateGraph(graph, refsFrom(results)), ctx).node}</>)
const box = (key: string) => document.querySelector(`[data-node="${key}"]`)
/** The button on the arrow into a box, that shows its inputs and hides them again. */
const inputsOf = (key: string) => document.querySelector<HTMLElement>(`[data-inputs-of="${key}"]`)!

describe('a leaf of a graph that names a calculation', () => {
  it('is drawn as that calculation under its own name: closed at first, its boxes one press away', async () => {
    drawn(gctx)
    const start = box('start')!
    expect(start.textContent).toContain('His starting probability')
    // It has inputs above it, not drawn until it is opened.
    expect(start.getAttribute('data-inputs')).toBe('above')
    expect(document.querySelectorAll('[data-node^="start.calc/"]')).toHaveLength(0)
    expect(inputsOf('start').getAttribute('aria-label')).toBe('Show the inputs')
    await userEvent.click(inputsOf('start'))
    expect(document.querySelectorAll('[data-node^="start.calc/"]').length).toBeGreaterThan(0)
    // The graph's value is still what is written under it.
    expect(document.body.textContent).toContain(String(1 / 50000))
  })

  it('has its parameters as boxes above it when the calculation is one box of them: the arrows end at the numbers typed in', async () => {
    drawn(gctx)
    const pool = box('pool')!
    expect(pool.textContent).toContain('The people it could have been')
    expect(pool.getAttribute('data-inputs')).toBe('above')
    expect(pool.textContent).not.toContain('inputs:')
    await userEvent.click(inputsOf('pool'))
    for (const id of ['reach', 'men']) {
      const given = box(`pool.calc/input:${id}`)!
      expect(given.textContent).toBe(`inputs:${id}`)
      expect(given.getAttribute('data-inputs')).toBe('none')
    }
  })

  it('ends the arrow only when the calculation is one given number, or the graph gives the number itself', () => {
    drawn(gctx)
    expect(box('same')!.getAttribute('data-inputs')).toBe('none')
    expect(box('same')!.textContent).toContain('If it was a given male')
    expect(box('given')!.getAttribute('data-inputs')).toBe('none')
  })

  it('stays a value on its own when the app has no calculations to draw', () => {
    drawn({ ...gctx, calc: undefined })
    expect(box('start')!.getAttribute('data-inputs')).toBe('none')
    expect(box('pool')!.textContent).not.toContain('inputs:')
  })
})
