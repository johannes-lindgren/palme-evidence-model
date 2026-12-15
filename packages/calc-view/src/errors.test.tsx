// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { createTheme } from '@mui/material'
import { evaluateGraph, evaluateTrees, type CalcError, type CalcTree, type GraphNode, type GraphResult } from '@repo/calc'
import { CalcTreeView, Connector, Fork, graphBlock, GraphFormula, ValueBadge, written, type GraphViewContext, type ViewContext } from './index'

/** How an error is drawn: its badge filled red, its arrow red, the reason only where it arose, and nothing else red. */

afterEach(cleanup)

const { palette } = createTheme()
const rgb = (hex: string) => `rgb(${[1, 3, 5].map((n) => parseInt(hex.slice(n, n + 2), 16)).join(', ')})`
const RED = rgb(palette.error.main)
/** Every element filled with the error's red: a badge, a piece of line, an arrowhead. */
const reds = (within: ParentNode = document) => [...within.querySelectorAll('*:not(path)')].filter((e) => {
    const s = getComputedStyle(e)
    return [s.backgroundColor, s.getPropertyValue('fill')].some((c) => c === RED || c === palette.error.main)
  })
const badges = () => [...document.querySelectorAll<HTMLElement>('[data-error]')]

describe('a badge and its arrow', () => {
  it('filled red with readable text for an error; white otherwise', () => {
    render(<ValueBadge label="Error" error />)
    const s = getComputedStyle(badges()[0])
    expect(s.backgroundColor).toBe(RED)
    expect(s.color).toBe(rgb(palette.error.contrastText.length === 4 ? '#ffffff' : palette.error.contrastText))
    cleanup()
    render(<ValueBadge label="1 in 3" />)
    expect(badges()).toEqual([])
    expect(reds()).toEqual([])
  })

  it.each([true, false])('the whole arrow is red: lines, badge and head (on the arrow: %s)', (between) => {
    render(<Connector label="Error" between={between} error />)
    // The badge, the line after it (and before it when it sits on the arrow), and the head.
    expect(reds()).toHaveLength(between ? 4 : 3)
    cleanup()
    render(<Connector label="3" between={between} />)
    expect(reds()).toEqual([])
  })

  it('in a fork only the branch with the error is red', () => {
    const block = (name: string, error?: boolean) => ({ node: <p>{name}</p>, out: name, error })
    render(<Fork branches={[block('a'), block('b', true), block('c')]} join={<p>join</p>} />)
    const columns = ['a', 'b', 'c'].map((name) => [...document.querySelectorAll('p')].find((p) => p.textContent === name)!.parentElement!.parentElement!)
    expect(columns.map((c) => reds(c).length > 0)).toEqual([false, true, false])
  })
})

const words = { error: (e: CalcError) => `why: ${e.kind}`, passedOn: () => 'passed on' }

describe('a value as written', () => {
  const ctx = { format: (x: number, unit: string) => `${x} ${unit}`, ...words }
  const bad = { ok: false, error: { kind: 'divideByZero' } } as const
  it('the value; the reason where it arose; only that it is an error where it was passed on', () => {
    expect(written(ctx, { ok: true, value: 2 }, 'guns')).toBe('2 guns')
    expect(written(ctx, { ok: true, value: 2 }, 'guns', true)).toBe('2 guns')
    expect(written(ctx, bad, '')).toBe('why: divideByZero')
    expect(written(ctx, bad, '', true)).toBe('passed on')
  })
  it('without words for it: the reason, else a dash', () => {
    expect(written({ format: ctx.format, error: ctx.error }, bad, '', true)).toBe('why: divideByZero')
    expect(written({ format: ctx.format }, bad, '')).toBe('–')
    expect(written(ctx, undefined, '')).toBe('–')
  })
})

describe('a calculation with an error', () => {
  const start = (input: string) => ({ op: 'start' as const, title: '', value: { input }, unit: '' })
  const trees: CalcTree<string>[] = [
    { id: 'rate', title: 'Rate', steps: [start('a'), { op: 'divide', title: '', by: { input: 'b' } }] },
    { id: 'other', title: 'Other', steps: [start('a')] },
    { id: 'top', title: 'Top', steps: [{ op: 'sum', title: '', branches: [{ steps: [{ op: 'start', title: '', value: { ref: 'rate' }, unit: '' }] }, { steps: [{ op: 'start', title: '', value: { ref: 'other' }, unit: '' }] }] }] },
  ]
  const ctx: ViewContext<string> = { label: (l) => l, format: String, folds: { open: ['rate', 'other'] }, ...words }
  it('says why once, at its box, then that it was passed on; the box beside it has its value', () => {
    render(<CalcTreeView result={evaluateTrees(trees, { a: 4, b: 0 }).top} ctx={ctx} />)
    expect(badges().map((b) => b.textContent)).toEqual(['why: divideByZero', 'passed on'])
    expect(document.body.textContent).toContain('4')
  })
  it('only its badges and arrows are red, not its boxes', () => {
    render(<CalcTreeView result={evaluateTrees(trees, { a: 4, b: 0 }).top} ctx={ctx} />)
    for (const card of document.querySelectorAll('[data-calc-node]')) {
      expect(getComputedStyle(card).backgroundColor).not.toBe(RED)
      expect(getComputedStyle(card).borderColor).not.toBe(RED)
    }
  })
  it('nothing is red, and no error is written, once the value is back', () => {
    render(<CalcTreeView result={evaluateTrees(trees, { a: 4, b: 2 }).top} ctx={ctx} />)
    expect(reds()).toEqual([])
    expect(document.body.textContent).not.toMatch(/why|passed on/)
  })
})

describe('a graph with an error', () => {
  const graph = (zero: number, off?: boolean): GraphNode<string> => ({
    id: 'root',
    title: 'Root',
    op: 'product',
    inputs: [
      { id: 'bad', title: 'Bad', op: 'ratio', off, inputs: [{ id: 'one', title: 'One', value: 1 }, { id: 'zero', title: 'Zero', value: zero }] },
      { id: 'good', title: 'Good', value: 5 },
    ],
  })
  const ctx: GraphViewContext<string> = { label: (l) => l, format: (r) => (r.ok ? String(r.value) : words.error(r.error)), chip: () => 'x', passedOn: words.passedOn }
  const draw = (r: GraphResult<string>) => {
    const b = graphBlock(r, ctx)
    render(<>{b.node}</>)
    return b
  }
  it('the reason at its node, and only that it was passed on out of the root', () => {
    const root = draw(evaluateGraph(graph(0)))
    expect(badges().map((b) => b.textContent)).toEqual(['why: divideByZero'])
    expect(root).toMatchObject({ out: 'passed on', error: true })
  })
  it('switched off, it counts as 1 and nothing is an error', () => {
    const root = draw(evaluateGraph(graph(0, true)))
    expect(badges()).toEqual([])
    expect(root).toMatchObject({ out: '5', error: false })
  })
  it('a formula names an input in error, without the reason', () => {
    render(<GraphFormula r={evaluateGraph({ ...graph(0), inputs: [{ ...graph(0).inputs![0], fold: true }, graph(0).inputs![1]] })} ctx={ctx} />)
    expect(document.body.textContent).toContain('Bad: passed on')
    expect(document.body.textContent).toContain('Good: 5')
    expect(document.body.textContent).not.toContain('why')
  })
})