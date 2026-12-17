// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { evaluateTrees, resolve, type CalcTree } from '@repo/calc'
import { BoxChip, BoxFormula, type ViewContext } from './index'

/**
 * A box whose formula is not one standard operator is a formula of its own. Its chip is a plain lowercase f, whatever
 * the box is called (a capital F reads as a standard operator, like a distribution function). Its formula opens with
 * the box's own symbol, or with f, never with f of all its inputs: what it does with them is the formula itself.
 */

const ctx: ViewContext<string> = { label: (s) => s, format: (x) => String(x) }
const ratioOfSum = (symbol?: string): CalcTree<string> => ({
  id: 'top',
  title: 'top',
  ...(symbol && { symbol }),
  symbols: { a: 'a', b: 'b', c: 'c' },
  steps: [
    { op: 'sum', title: 'a plus b', branches: [{ steps: [{ op: 'start', title: 'a', value: { input: 'a' }, unit: '' }] }, { steps: [{ op: 'start', title: 'b', value: { input: 'b' }, unit: '' }] }] },
    { op: 'divide', title: 'over c', by: { input: 'c' } },
  ],
})
const drawn = (symbol?: string) => {
  const res = resolve(evaluateTrees([ratioOfSum(symbol)], { a: 1, b: 2, c: 3 }).top, (s: string) => s)
  const box = res.boxes[res.root]
  /** The LaTeX a drawing holds (KaTeX keeps it in an annotation). */
  const tex = (html: string) => [...html.matchAll(/<annotation encoding="application\/x-tex">([^<]*)<\/annotation>/g)].map((m) => m[1])
  return { chip: tex(renderToStaticMarkup(<BoxChip box={box} />)), formula: tex(renderToStaticMarkup(<BoxFormula res={res} box={box} ctx={ctx} />))[0] }
}

describe('a box with a formula of its own', () => {
  it('has a plain f on its chip, and its formula opens with f, not f of its inputs', () => {
    const { chip, formula } = drawn()
    expect(chip).toEqual(['f'])
    expect(formula.startsWith('f = ')).toBe(true)
    expect(formula).not.toContain('\\left(a')
  })

  it('has a plain f on its chip even when the box itself is called F; its formula opens with F', () => {
    const { chip, formula } = drawn('F')
    expect(chip).toEqual(['f'])
    expect(formula.startsWith('F = ')).toBe(true)
  })
})
