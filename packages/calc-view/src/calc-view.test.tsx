import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { evaluateGraph, evaluateTrees, offKey, type CalcTree } from '@repo/calc'
import { Fork } from './Fork'
import { CalcTreeView, graphBlock, operation, TreeNode, type GraphViewContext, type ViewContext } from './index'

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

  it('offers boxes or a formula on every tree that folds, a single step too', () => {
    expect(html('people')).toContain('aria-label="Show as a formula"')
    expect(html('one')).toContain('aria-label="Show as a formula"')
    const single = evaluateTrees([{ id: 's', title: 'Single', steps: [{ op: 'start', title: 'Only', value: 1, unit: 'guns' }] }], values)
    expect(renderToStaticMarkup(<CalcTreeView result={single.s} ctx={ctx} />)).toContain('Show as a formula')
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

describe('formula display', () => {
  const formulaTrees: CalcTree<string>[] = [
    {
      id: 'h',
      title: 'Handguns',
      symbol: 'H',
      display: 'formula',
      symbols: { reach: 'N', men: 'p' },
      steps: [
        { op: 'start', title: 'Within reach', value: { input: 'reach' }, unit: 'people' },
        { op: 'divide', title: 'Everyone', by: { input: 'men' } },
        { op: 'times', title: 'Handguns', by: { input: 'k' }, unit: 'guns' },
      ],
    },
    {
      id: 'mixed',
      title: 'Mixed',
      steps: [
        {
          op: 'sum',
          title: 'All guns',
          branches: [
            { title: 'As a formula', display: 'formula', steps: [{ op: 'start', title: 'H', value: { ref: 'h' }, unit: 'guns' }, { op: 'times', title: 'Half', by: 0.5 }] },
            { title: 'As boxes', steps: [{ op: 'start', title: 'Illegal box', value: { input: 'illegal' }, unit: 'guns' }] },
          ],
        },
      ],
    },
  ]
  const r = evaluateTrees(formulaTrees, values)
  const draw = (id: string) => renderToStaticMarkup(<CalcTreeView result={r[id]} ctx={{ ...ctx, formulaWhere: 'where' }} />)

  it('draws a tree marked as a formula as its formula and its symbols, keeping its boxes hidden', () => {
    const s = draw('h')
    // KaTeX keeps the LaTeX in its MathML annotation.
    expect(s).toContain('H = \\frac{N \\cdot x_{1}}{p}')
    // No line with the numbers filled in: the "where" list has them.
    expect(s).not.toContain('\\frac{100{,}000')
    // The value is on the badge under the formula, not repeated as a line of its own.
    expect(s).not.toContain('\\approx')
    // The boxes stay on the page, hidden, so switching back keeps them as they were.
    expect(s).toContain('Within reach')
    expect(s).toContain('aria-pressed="true"')
    expect(s).toContain('aria-label="Show as boxes"')
    const legend = s.slice(s.indexOf('>where<'))
    const at = order(legend, ['where', 'inputs:reach', 'inputs:k', 'inputs:men'])
    expect(at.every((x) => x >= 0)).toBe(true)
    expect([...at].sort((a, b) => a - b)).toEqual(at)
  })

  it('draws only boxes, with no switch, where formulas are not offered (an overview)', () => {
    const s = renderToStaticMarkup(<CalcTreeView result={r.h} ctx={{ ...ctx, formulas: false }} />)
    expect(s).toContain('Within reach')
    expect(s).not.toContain('katex')
    expect(s).not.toContain('aria-pressed')
  })

  it('mixes: one branch as a formula that uses another tree, written out as if it were there, the other as boxes', () => {
    const s = draw('mixed')
    // The used tree is written out in the formula, and drawn as its own card (its boxes inside), with no link line.
    expect(s).toContain('\\cdot 0.5')
    expect(s).toContain('Within reach')
    expect(s).not.toMatch(/role="button"[^>]*>Handguns/)
    expect(draw('h')).toContain('data-calc-def="h"')
    expect(s).toContain('Illegal box')
  })
})

describe('controls come from the box itself', () => {
  // A share counted as x of n that is a piece of evidence, multiplied into a count.
  const tree: CalcTree<string> = {
    id: 'held',
    title: 'Held out',
    steps: [
      {
        op: 'product',
        title: 'Weight',
        branches: [
          { steps: [{ op: 'beta', title: 'Holds out', evidence: 'untested', count: 'holdouts', where: { x: 'held out', n: 'owners' }, unit: 'probability' }] },
          { steps: [{ op: 'start', title: 'Guns', value: { input: 'guns' }, unit: 'guns' }] },
        ],
      },
    ],
  }
  const v = { holdouts: 0, holdouts_total: 482, guns: 2 }
  const ctx: ViewContext<string> = {
    label: (l) => l,
    format: (x) => String(x),
    inputs: (ids) => <span>{ids.map((id) => `[input ${id}]`).join('')}</span>,
    editValue: (id) => <span>[edit {id}]</span>,
    evidenceControls: (ids) => <span>[switch {ids.join(',')}]</span>,
  }
  const draw = (values: Record<string, number>) => renderToStaticMarkup(<CalcTreeView result={evaluateTrees([tree], values).held} ctx={ctx} />)

  it('gives every box that is evidence its switch, and every number of a count its edit', () => {
    const html = draw(v)
    expect(html).toContain('[switch untested]')
    expect(html).toContain('[edit holdouts]')
    expect(html).toContain('[edit holdouts_total]')
    expect(html).toContain('[input guns]')
  })

  it('places the evidence controls itself: in the box’s top left, apart from the fold and formula buttons', () => {
    const html = draw(v)
    const at = html.indexOf('[switch untested]')
    // The shared box puts them in its own top-left holder (node-actions), not the top-right one (node-switches).
    const holder = html.lastIndexOf('node-actions', at)
    expect(holder).toBeGreaterThan(-1)
    expect(html.slice(holder, at)).not.toContain('node-switches')
  })

  it('gives the tree its other title while its evidence is switched off', () => {
    const titled = { ...tree, titleOff: 'Every gun equal' }
    const html = renderToStaticMarkup(<CalcTreeView result={evaluateTrees([titled], { ...v, [offKey('untested')]: 1 }).held} ctx={ctx} />)
    expect(html).toContain('Every gun equal')
    expect(renderToStaticMarkup(<CalcTreeView result={evaluateTrees([titled], v).held} ctx={ctx} />)).not.toContain('Every gun equal')
  })

  it('switched off, the evidence counts as nothing and its switch stays', () => {
    const on = evaluateTrees([tree], v).held.value
    const off = evaluateTrees([tree], { ...v, [offKey('untested')]: 1 }).held.value
    expect(on).toBeCloseTo((1 / 484) * 2, 12)
    expect(off).toBe(2)
    expect(draw({ ...v, [offKey('untested')]: 1 })).toContain('[switch untested]')
  })
})
describe('every view places controls through the box, the same way', () => {
  // Where a control sits: in the box's top-left holder (always shown) or its top-right one (the boxes/formula switch).
  const holderOf = (html: string, marker: string) => {
    const at = html.indexOf(marker)
    const holder = html.lastIndexOf('class="node-actions', at)
    if (at < 0 || holder < 0) return 'none'
    return html.startsWith('class="node-actions node-switches', holder) ? 'top right' : 'top left'
  }

  it('a box puts its own controls top left and its boxes/formula switch top right, never the other way round', () => {
    const html = renderToStaticMarkup(<TreeNode title="T" leading={<span>[controls]</span>} inside={<span>boxes</span>} formula={<span>formula</span>} displayLabel={(f) => (f ? '[to boxes]' : '[to formula]')} />)
    expect(holderOf(html, '[controls]')).toBe('top left')
    expect(holderOf(html, '[to formula]')).toBe('top right')
  })

  it('a graph gives each node its controls through the box: folded or a leaf, top left', () => {
    const graph = evaluateGraph<string>({
      id: 'all',
      op: 'product',
      inputs: [
        { id: 'a', title: 'Leaf', value: 2 },
        { id: 'b', title: 'Folded', op: 'product', fold: true, inputs: [{ id: 'c', value: 3 }] },
      ],
    })
    const gctx: GraphViewContext<string> = {
      label: (l) => l,
      format: (r) => String(r.value),
      chip: () => 'x',
      controls: (r) => <span>[controls {r.node.id}]</span>,
      displayLabel: (f) => (f ? '[to boxes]' : '[to formula]'),
    }
    const html = renderToStaticMarkup(<>{graphBlock(graph, gctx).node}</>)
    expect(holderOf(html, '[controls a]')).toBe('top left')
    expect(holderOf(html, '[controls b]')).toBe('top left')
    expect(holderOf(html, '[to formula]')).toBe('top right')
  })

  it('a calculation’s evidence box gets the same: controls top left, the tree’s formula switch top right', () => {
    const tree: CalcTree<string> = { id: 't', title: 'T', steps: [{ op: 'beta', title: 'Holds out', evidence: 'e', count: 'k' }] }
    const ctx: ViewContext<string> = { label: (l) => l, format: (x) => String(x), evidenceControls: (ids) => <span>[controls {ids.join()}]</span>, displayLabel: (f) => (f ? '[to boxes]' : '[to formula]') }
    const html = renderToStaticMarkup(<CalcTreeView result={evaluateTrees([tree], { k: 0, k_total: 4 }).t} ctx={ctx} />)
    expect(holderOf(html, '[controls e]')).toBe('top left')
    expect(holderOf(html, '[to formula]')).toBe('top right')
  })
})

describe('no box writes maths by hand', () => {
  // Every expression comes from the model's formula (formulaOf, toLatex).
  // Vite reads the files (vitest runs on it); this package has no Vite types.
  // @ts-expect-error import.meta.glob is Vite's
  const sources: Record<string, string> = import.meta.glob(['./*.tsx', '!./*.test.tsx'], { query: '?raw', import: 'default', eager: true })
  it.each(Object.entries(sources))('%s has no hand-written formula', (_, src) => {
    expect(src).not.toMatch(/\\\\frac|\\\\sqrt|\\\\times|\\\\cdot/)
  })

  it('draws a counted share from its formula: the same symbols as boxes and as a formula', () => {
    const tree: CalcTree<string> = { id: 't', title: 'T', steps: [{ op: 'beta', title: 'Holds out', count: 'k', where: { x: 'held out', n: 'owners' } }] }
    const ctx: ViewContext<string> = { label: (l) => l, format: (x) => String(x) }
    const html = renderToStaticMarkup(<CalcTreeView result={evaluateTrees([tree], { k: 0, k_total: 4 }).t} ctx={ctx} />)
    // The input boxes and the where list both name x and n with what they count.
    expect(html.split('held out').length - 1).toBeGreaterThanOrEqual(2)
    expect(html.split('owners').length - 1).toBeGreaterThanOrEqual(2)
  })
})

describe('bare operation', () => {
  it('draws an operation with nothing of its own as its chip alone, where the branches meet', () => {
    const s = renderToStaticMarkup(<Fork branches={[{ node: <span>a</span> }, { node: <span>b</span> }]} join={<TreeNode corner="Σ" />} />)
    expect(s).toContain('bare-operation')
    expect(s).not.toContain('MuiPaper')
    const card = renderToStaticMarkup(<TreeNode corner="Σ" title="Sum" />)
    expect(card).toContain('MuiPaper')
  })
})

describe('a reused calculation', () => {
  const part = { title: 'Nearby guns', description: 'Counted from the list', steps: [{ op: 'start' as const, title: 'Guns', value: { input: 'reach' }, unit: 'guns' }, { op: 'times' as const, title: 'Nearby', by: 0.5 }] }
  const other = { steps: [{ op: 'start' as const, title: 'Illegal', value: { input: 'illegal' }, unit: 'guns' }] }
  const inline: CalcTree<string> = { id: 'w', title: 'Weight', steps: [{ op: 'product', title: 'Both', branches: [part, other] }] }
  const extracted: CalcTree<string>[] = [
    { id: 'nearby', ...part },
    { id: 'w', title: 'Weight', steps: [{ op: 'product', title: 'Both', branches: [{ steps: [{ op: 'start', title: 'Nearby guns', value: { ref: 'nearby' }, unit: 'guns' }] }, other] }] },
  ]
  const draw = (r: ReturnType<typeof evaluateTrees<string>>[string], startCollapsed?: boolean) =>
    renderToStaticMarkup(<CalcTreeView result={r} ctx={{ ...ctx, formulaWhere: 'where' }} startCollapsed={startCollapsed} />)

  it('draws exactly as if it were written where it is used, folded or not as the view says', () => {
    const a = evaluateTrees([inline], values).w
    const b = evaluateTrees(extracted, values).w
    expect(b.value).toBe(a.value)
    expect(draw(b)).toBe(draw(a))
    expect(draw(b, true)).toBe(draw(a, true))
  })

  it('has no link line in any box: the calculation itself is drawn', () => {
    const s = draw(evaluateTrees(extracted, values).w)
    expect(s).not.toContain('role="button"')
    expect(s).toContain('Counted from the list')
  })
})

describe('which boxes start folded', () => {
  const trees: CalcTree<string>[] = [
    { id: 'nearby', title: 'Nearby guns', steps: [{ op: 'start', title: 'Guns within reach', value: { input: 'reach' }, unit: 'guns' }] },
    { id: 'w', title: 'Weight', steps: [{ op: 'product', title: 'Both', branches: [{ steps: [{ op: 'start', title: 'Nearby guns', value: { ref: 'nearby' }, unit: 'guns' }] }, { steps: [{ op: 'start', title: 'Illegal', value: { input: 'illegal' }, unit: 'guns' }] }] }] },
  ]
  const r = evaluateTrees(trees, values)
  const draw = (folded: string[]) => renderToStaticMarkup(<CalcTreeView result={r.w} ctx={{ ...ctx, folded: (id) => folded.includes(id) }} />)

  it('is set by the view: the same calculation starts folded in one view and open in another', () => {
    const open = draw([])
    const folded = draw(['nearby'])
    // Open: its inside is drawn; folded: only its title and value, with the chevron to unfold it.
    expect(open).toContain('Guns within reach')
    expect(folded).not.toContain('Guns within reach')
    expect(folded).toContain('Nearby guns')
    expect(folded).toContain('aria-expanded="false"')
    // Every other box is as it was.
    expect(folded).toContain('Illegal')
  })
})
