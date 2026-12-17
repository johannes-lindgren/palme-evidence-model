import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { Fork } from './Fork'
import { NestRoot, NodeTree, TreeNode, type ViewNode } from './index'

/**
 * The arrow into a box: its inputs' lines meet in one line, and one arrow goes on from there into the box, on its chip:
 * one point where everything comes in. The button that hides the inputs is on that arrow; folded, a short arrow is
 * left, with the button that shows them at its tail. A box with no inputs has no arrow into it.
 */

const HEAD = /M0,0 L14,0 L7,9 z/g
const heads = (s: string) => (s.match(HEAD) ?? []).length
const block = (name: string) => ({ node: <span>{name}</span>, out: name })
const toggle = (open: boolean) => ({ open, set: () => {}, label: open ? 'Hide the inputs' : 'Show the inputs', of: 'x' })

describe('the arrow into a box', () => {
  it('is one, however many inputs come in: their lines meet above it', () => {
    for (const n of [1, 2, 3]) {
      const s = renderToStaticMarkup(<Fork branches={Array.from({ length: n }, (_, k) => block(`b${k}`))} join={<TreeNode corner="÷" title="Divided" />} />)
      expect(heads(s), String(n)).toBe(1)
      expect(s.match(/data-fork-arrow/g), String(n)).toHaveLength(1)
      expect(s.match(/data-fork-line/g), String(n)).toHaveLength(n)
    }
  })

  it('ends on the box’s chip, which is right under it', () => {
    const s = renderToStaticMarkup(<Fork branches={[block('a'), block('b')]} join={<TreeNode corner="Σ" title="Sum" />} />)
    // The arrow, then the card with its chip: nothing in between.
    expect(s.indexOf('data-fork-arrow')).toBeLessThan(s.indexOf('data-fork-join'))
    expect(s.indexOf('data-op-chip')).toBeGreaterThan(s.indexOf('data-fork-join'))
  })

  it('carries the button that hides the inputs, when the box folds', () => {
    const s = renderToStaticMarkup(<Fork branches={[block('a'), block('b')]} join={<TreeNode corner="Σ" title="Sum" />} toggle={toggle(true)} />)
    expect(s.match(/data-button="inputs"/g)).toHaveLength(1)
    expect(s).toMatch(/aria-pressed="true" aria-label="Hide the inputs"/)
    // On the one arrow, below where the lines meet, above the head.
    const arrow = s.slice(s.indexOf('data-fork-arrow'), s.indexOf('data-fork-join'))
    expect(arrow).toContain('data-button="inputs"')
    expect(heads(arrow)).toBe(1)
    expect(arrow.indexOf('data-button="inputs"')).toBeLessThan(arrow.search(HEAD))
    // One that does not fold has none.
    expect(renderToStaticMarkup(<Fork branches={[block('a')]} join={<TreeNode corner="Σ" title="Sum" />} />)).not.toContain('data-button')
  })
})

describe('a box with inputs, folded', () => {
  const root = (open: boolean, inputs = [{ key: 'in', card: { title: 'Input', value: true }, inputs: [], folds: false, startOpen: true }]): ViewNode => ({
    key: 'top',
    card: { title: 'Top', corner: '÷' },
    inputs,
    folds: true,
    startOpen: open,
    toggleLabel: (x) => (x ? 'Hide the inputs' : 'Show the inputs'),
  })

  it('has a short arrow into its chip, the button that shows the inputs at its tail', () => {
    const s = renderToStaticMarkup(<NodeTree root={root(false)} />)
    expect(s).not.toContain('Input')
    expect(s).toMatch(/data-button="inputs" data-inputs-of="top" aria-pressed="false" aria-label="Show the inputs"/)
    expect(heads(s)).toBe(1)
    // The button, the head, then the card with its chip: the arrow comes in on the chip.
    expect(s.indexOf('data-button="inputs"')).toBeLessThan(s.search(HEAD))
    expect(s.search(HEAD)).toBeLessThan(s.indexOf('data-node="top"'))
    expect(s).toContain('data-op-chip')
    // Nothing on the card itself shows the inputs.
    const card = s.slice(s.indexOf('data-node="top"'))
    expect(card).not.toContain('data-button="inputs"')
  })

  it('open, has its inputs above it and the same button on their arrow, now to hide them', () => {
    const s = renderToStaticMarkup(<NodeTree root={root(true)} />)
    expect(s).toContain('Input')
    expect(s).toMatch(/data-inputs-of="top" aria-pressed="true" aria-label="Hide the inputs"/)
    expect(s.match(/data-button="inputs"/g)).toHaveLength(1)
  })

  it('a box with no inputs has no arrow into it and no button', () => {
    const s = renderToStaticMarkup(<NodeTree root={root(false, [])} />)
    expect(heads(s)).toBe(0)
    expect(s).not.toContain('data-button="inputs"')
    // Nor a chip: no arrow comes in for it to join.
    expect(s).not.toContain('data-op-chip')
  })
})

describe('the edge of the backdrop', () => {
  const block = (name: string, node: ReactNode = <span>{name}</span>) => ({ node, out: name })
  const nested = <Fork branches={[block('a'), block('b', <Fork branches={[block('c'), block('d')]} join={<TreeNode title="Inner" value />} />)]} join={<TreeNode title="Outer" value />} />

  it('only the outermost fork on a backdrop reaches its edge and fades out there; a fork inside it does not scroll on its own', () => {
    const s = renderToStaticMarkup(<NestRoot>{nested}</NestRoot>)
    expect(s.match(/data-fork="/g)).toHaveLength(2)
    expect(s.match(/data-fork-edge="true"/g)).toHaveLength(1)
    expect(s.indexOf('data-fork-edge')).toBeLessThan(s.indexOf('Inner'))
  })

  it('a backdrop inside a fork (a box opened in a dialog from a box in the tree) has an edge of its own', () => {
    // React passes context on through a portal: the dialog's tree sits inside the page's fork as far as React knows.
    const s = renderToStaticMarkup(<NestRoot><Fork branches={[block('a'), block('b', <NestRoot>{nested}</NestRoot>)]} join={<TreeNode title="Page" value />} /></NestRoot>)
    expect(s.match(/data-fork-edge="true"/g)).toHaveLength(2)
  })

  it('a fork that is not on a backdrop stays inside what holds it', () => {
    expect(renderToStaticMarkup(nested)).not.toContain('data-fork-edge')
  })
})
