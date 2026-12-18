// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { evaluateGraph, evaluateTrees, type CalcTree, type GraphNode } from '@repo/calc'
import { CalcTreeView, ChainFormula, graphBlock, GraphOpChip, type GraphViewContext, type ViewContext, type ViewNode } from './index'
import { jumpToDefinition } from './jump'
import { marker } from './marker'
import { pathToInput } from './view-node'

/**
 * A symbol in a box's formula that stands for another box is a link to that box. Clicked in a real (simulated) DOM:
 * the box's inputs open if they were closed, the page goes to the input's own box, and nothing else on the page moves.
 */

/** Every box the page was scrolled to, by its node. jsdom does not scroll, so the call is what is checked. */
let scrolledTo: (string | null)[] = []
/** Every box that was marked, by its node, with how: jsdom does not animate, so the call is what is checked. */
let marked: [node: string | null, shadows: string[]][] = []
beforeEach(() => {
  scrolledTo = []
  marked = []
  Element.prototype.scrollIntoView = function (this: Element) {
    scrolledTo.push(this.getAttribute('data-node'))
  }
  Element.prototype.animate = function (this: Element, frames: Keyframe[]) {
    marked.push([this.getAttribute('data-node'), frames.map((f) => String(f.boxShadow))])
    return {} as Animation
  }
})
afterEach(cleanup)

const trees: CalcTree<string>[] = [
  {
    id: 'people',
    title: 'Possible perpetrators',
    symbol: 'N',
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
]
const results = evaluateTrees(trees, { reach: 100000, men: 0.5 })
const onRef = vi.fn()
const ctx: ViewContext<string> = {
  label: (s) => s,
  format: (x, unit) => `${x} ${unit}`,
  inputs: (ids) => <span>inputs:{ids.join(',')}</span>,
  onRef,
  // The box under test starts closed, as the boxes of a suspect's tree do.
  folds: { folded: ['one'] },
  toggleLabel: (open) => (open ? 'Hide the inputs' : 'Show the inputs'),
  displayLabel: (f) => (f ? 'Hide the formula' : 'Show the formula'),
}

const box = (key: string) => document.querySelector(`[data-node="${key}"]`)
const link = (id: string) => document.querySelector<HTMLElement>(`[data-ref="${id}"]`)!

describe('a link in a chain’s formula', () => {
  it('opens the box’s inputs and goes to the box it names, on the same page', async () => {
    onRef.mockClear()
    render(<CalcTreeView result={results.one} ctx={ctx} />)
    // Closed: the box it is worked out from is not drawn.
    expect(box('one/people')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Show the formula' }))
    expect(link('people')).not.toBeNull()
    await userEvent.click(link('people'))
    await waitFor(() => expect(scrolledTo).toEqual(['one/people']))
    expect(box('one/people')).not.toBeNull()
    // The formula it was clicked in is still shown, and the page was not sent anywhere else.
    expect(link('people')).not.toBeNull()
    expect(onRef).not.toHaveBeenCalled()
  })

  it('marks the box it went to: filled inside its own edge and fading out, not a ring around it', async () => {
    render(<CalcTreeView result={results.one} ctx={ctx} />)
    await userEvent.click(screen.getByRole('button', { name: 'Show the formula' }))
    await userEvent.click(link('people'))
    await waitFor(() => expect(marked.map(([node]) => node)).toEqual(['one/people']))
    const shadows = marked[0][1]
    // A ring outside the box is cut off by the edge of a wide fork, and reads as the box having focus.
    for (const x of shadows) expect(x.startsWith('inset '), x).toBe(true)
    // It ends as nothing: the box is left as it was.
    expect(shadows.at(-1)).toContain(marker(0))
    expect(shadows[0]).not.toContain(marker(0))
  })

  it('only goes to the box when the inputs are open already, and leaves them open', async () => {
    render(<CalcTreeView result={results.one} ctx={{ ...ctx, folds: undefined }} />)
    expect(box('one/people')).not.toBeNull()
    await userEvent.click(screen.getAllByRole('button', { name: 'Show the formula' }).at(-1)!)
    await userEvent.click(link('people'))
    await waitFor(() => expect(scrolledTo).toEqual(['one/people']))
    expect(box('one/people')).not.toBeNull()
  })

  it('works from the keyboard', async () => {
    render(<CalcTreeView result={results.one} ctx={ctx} />)
    await userEvent.click(screen.getByRole('button', { name: 'Show the formula' }))
    link('people').focus()
    await userEvent.keyboard('{Enter}')
    await waitFor(() => expect(scrolledTo).toEqual(['one/people']))
  })

  it('drawn on its own, outside a box, asks the app where the calculation is', async () => {
    onRef.mockClear()
    render(<ChainFormula r={results.one} ctx={ctx} />)
    await userEvent.click(link('people'))
    expect(onRef).toHaveBeenCalledWith('people')
    expect(scrolledTo).toEqual([])
  })
})

describe('going to where a calculation is defined', () => {
  it('marks the calculation’s own box, not the boxes it is worked out from', () => {
    render(<CalcTreeView result={results.one} ctx={{ ...ctx, folds: undefined }} />)
    // Its inputs are drawn above it.
    expect(box('one/people')).not.toBeNull()
    expect(jumpToDefinition('one')).toBe(true)
    expect(marked).toHaveLength(1)
    const own = [...document.querySelectorAll('[data-fork-join]')].at(-1)!.firstElementChild!
    expect(marked[0][0]).toBe(own.getAttribute('data-node'))
    expect(marked[0][0]).not.toBe('one/people')
  })

  it('marks the box itself when its inputs are closed', () => {
    render(<CalcTreeView result={results.one} ctx={ctx} />)
    expect(box('one/people')).toBeNull()
    expect(jumpToDefinition('one')).toBe(true)
    expect(marked.map(([node]) => node)).toEqual([document.querySelector('[data-calc-def="one"] [data-node]')!.getAttribute('data-node')])
  })

  it('says so when it is not on the page', () => {
    render(<CalcTreeView result={results.one} ctx={ctx} />)
    expect(jumpToDefinition('nowhere')).toBe(false)
    expect(marked).toEqual([])
  })
})

const graph: GraphNode<string> = {
  id: 'weight',
  title: 'His weight',
  op: 'product',
  fold: true,
  inputs: [
    { id: 'start', title: 'Starting probability', value: 0.001, symbol: 'p' },
    { id: 'evidence', title: 'All evidence', op: 'product', fold: true, symbol: 'F', inputs: [{ id: 'gun', title: 'The gun', value: 100 }, { id: 'age', title: 'His age', value: 2 }] },
  ],
}
const gctx: GraphViewContext<string> = {
  label: (s) => s,
  format: (r) => (r.ok ? String(r.value) : 'none'),
  chip: (op) => <GraphOpChip op={op} />,
  toggleLabel: (open) => (open ? 'Hide the inputs' : 'Show the inputs'),
  displayLabel: (f) => (f ? 'Hide the formula' : 'Show the formula'),
}

describe('a symbol in a graph node’s formula', () => {
  it('is a link for every input: each opens the inputs and goes to its own box', async () => {
    render(<>{graphBlock(evaluateGraph(graph), gctx).node}</>)
    expect(box('start')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Show the formula' }))
    // One row per input, each with its link.
    expect([...document.querySelectorAll('[data-formula-row] [data-ref]')].map((e) => e.getAttribute('data-ref'))).toEqual(['start', 'evidence'])
    await userEvent.click(link('evidence'))
    await waitFor(() => expect(scrolledTo).toEqual(['evidence']))
    expect(box('start')).not.toBeNull()
    // The input's own inputs stay as they were: only the box asked for is shown.
    expect(box('gun')).toBeNull()
    await userEvent.click(link('start'))
    await waitFor(() => expect(scrolledTo).toEqual(['evidence', 'start']))
  })

  it('that stands for an input’s input (Bayes’ rule writes its weight out as p times F) opens the boxes on the way to it', async () => {
    // p·F / (p·F + W): the weight is an input drawn open beside the rule, so p and F, the weight's own inputs, are written out.
    const weight: GraphNode<string> = { ...graph, fold: false }
    const bayes: GraphNode<string> = { id: 'bayes', title: 'Bayes’ rule', op: 'normalise', fold: true, inputs: [weight, { id: 'others', title: 'Everyone else', value: 5, symbol: 'W' }] }
    render(<>{graphBlock(evaluateGraph(bayes), gctx).node}</>)
    expect(box('weight')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Show the formula' }))
    expect([...document.querySelectorAll('[data-formula-row] [data-ref]')].map((e) => e.getAttribute('data-ref'))).toEqual(['start', 'evidence', 'others'])
    await userEvent.click(link('start'))
    await waitFor(() => expect(scrolledTo).toEqual(['start']))
    expect(box('weight')).not.toBeNull()
    // The weight's inputs closed by the reader: the link opens them again.
    await userEvent.click(document.querySelector<HTMLElement>('[data-inputs-of="weight"]')!)
    await waitFor(() => expect(box('start')).toBeNull())
    await userEvent.click(link('start'))
    await waitFor(() => expect(scrolledTo).toEqual(['start', 'start']))
    expect(box('start')).not.toBeNull()
    // Nothing further up is opened.
    expect(box('gun')).toBeNull()
  })
})

describe('the way to the box a link names', () => {
  const leaf = (key: string, def?: string): ViewNode => ({ key, def, card: {}, inputs: [], folds: false, startOpen: true })
  const node = (key: string, inputs: ViewNode[], def?: string): ViewNode => ({ key, def, card: {}, inputs, folds: true, startOpen: false })
  const keys = (p?: ViewNode[]) => p?.map((x) => x.key)

  it('is an own input when there is one, by the calculation it is or by its key', () => {
    const n = node('top', [leaf('top/a', 'a'), leaf('b')])
    expect(keys(pathToInput(n, 'a'))).toEqual(['top/a'])
    expect(keys(pathToInput(n, 'b'))).toEqual(['b'])
  })

  it('takes the nearest: an input before the same calculation drawn again further up', () => {
    const n = node('top', [node('top/x', [leaf('top/x/a', 'a')], 'x'), leaf('top/a', 'a')])
    expect(keys(pathToInput(n, 'a'))).toEqual(['top/a'])
  })

  it('passes through the inputs between, and is nothing when no box above is named so', () => {
    const n = node('top', [node('mid', [leaf('deep')])])
    expect(keys(pathToInput(n, 'deep'))).toEqual(['mid', 'deep'])
    expect(pathToInput(n, 'top')).toBeUndefined()
    expect(pathToInput(n, 'elsewhere')).toBeUndefined()
  })
})
