import { createTheme } from '@mui/material'
import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { evaluateGraph, evaluateTrees, offKey, type CalcTree, must } from '@repo/calc'
import { Fork } from './Fork'
import { CalcTreeView, graphBlock, NodeTree, OnOffToggle, operation, treeNode, TreeNode, type Folds, type GraphFolds, type GraphViewContext, type ViewContext } from './index'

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
/** Folds with the formula switched on for the given cards (or all), and their inputs hidden; the rest as they start. */
const showing = (on: string[] | 'all'): GraphFolds => {
  const is = (id: string) => on === 'all' || on.includes(id)
  return { isOpen: (id, d) => !is(id) && !!d, toggle: () => {}, isFormula: (id) => is(id), setFormula: () => {} }
}

describe('CalcTreeView', () => {
  it('draws one box per named value: a chain of unnamed steps is one box, its parameters boxes above it, its value out of it', () => {
    const s = html('people')
    const at = order(s, ['inputs:reach', 'inputs:men', 'inputs:alone', 'Possible perpetrators', 'Anyone within walking', '14000 people'])
    expect(at.every((x) => x >= 0)).toBe(true)
    expect([...at].sort((a, b) => a - b)).toEqual(at)
    // The steps have no box of their own: they are not named.
    expect(s).not.toContain('Within reach')
    expect(s).not.toContain('Witnesses described a man.')
  })

  it('shows each parameter through the app’s callback, one at a time: each is a box of its own', () => {
    const s = html('people')
    for (const id of ['reach', 'men', 'alone']) expect(s.split(`inputs:${id}<`)).toHaveLength(2)
    expect(s).not.toContain('inputs:reach,')
  })

  it('draws every branch with its own result, then the sum box and the total', () => {
    const s = html('guns')
    // Each titled branch is its one step, named by the branch; the sum, named by the tree.
    const at = order(s, ['Never tested', '1 guns', 'Illegal', '10 guns', '>Guns<', '11 guns'])
    expect(at.every((x) => x >= 0)).toBe(true)
    expect([...at].sort((a, b) => a - b)).toEqual(at)
  })

  it('offers boxes or a formula on every tree that has boxes to fold; a single step is just its card', () => {
    expect(html('people')).toContain('aria-label="Show as a formula"')
    expect(html('one')).toContain('aria-label="Show as a formula"')
    const single = evaluateTrees([{ id: 's', title: 'Single', steps: [{ op: 'start', title: 'Only', value: 1, unit: 'guns' }] }], values)
    const one = renderToStaticMarkup(<CalcTreeView result={single.s} ctx={ctx} />)
    expect(one).toContain('Single')
    expect(one).not.toContain('Show as a formula')
  })

  it('draws one arrowhead into every box with inputs, where their lines meet, but none after the tree’s result', () => {
    const heads = (s: string) => (s.match(/M0,0 L14,0 L7,9 z/g) ?? []).length
    // Its three parameters into the one box; two titled branches into the sum; another calculation into the box that
    // uses it: each one arrow, where the lines from its inputs meet.
    expect(heads(html('people'))).toBe(1)
    expect(html('people').match(/data-fork-line/g)).toHaveLength(3)
    // The arrow comes in on its chip: the operation on what is above it.
    expect(html('people')).toContain('data-op-chip')
    // A branch that is one parameter is that value's box, its number in it: nothing comes into it.
    expect(heads(html('guns'))).toBe(1)
    expect(html('guns').match(/data-fork-line/g)).toHaveLength(2)
    expect(html('guns')).toContain('inputs:k<')
    // Another calculation into the box that uses it; that calculation is reused, so it starts folded: the short arrow
    // into it, with the button that shows its inputs at the tail.
    expect(heads(html('one'))).toBe(2)
    expect(html('one').match(/data-button="inputs"/g)).toHaveLength(2)
  })

  it('writes a probability with the app’s formatter, and the calculation it uses with its own value', () => {
    const s = html('one')
    expect(s).toContain('14000 people')
    expect(s).toContain('1 in 14000')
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
            { title: 'As a formula', steps: [{ op: 'start', title: 'H', value: { ref: 'h' }, unit: 'guns' }, { op: 'times', title: 'Half', by: 0.5 }] },
            { title: 'As boxes', steps: [{ op: 'start', title: 'Illegal box', value: { input: 'illegal' }, unit: 'guns' }] },
          ],
        },
      ],
    },
  ]
  const r = evaluateTrees(formulaTrees, values)
  // Each card's formula is off until switched on: these cards have it on, and their inputs hidden.
  const draw = (id: string, on: string[]) => renderToStaticMarkup(<NodeTree root={treeNode(r[id], { ...ctx, formulaWhere: 'where' })} folds={showing(on)} />)

  // A chip is drawn by KaTeX too: a formula is the one on a line of its own (display mode).
  it('starts every card with its formula off', () => {
    const s = renderToStaticMarkup(<CalcTreeView result={r.h} ctx={ctx} />)
    expect(s).not.toContain('katex-display')
    expect(s).toContain('Handguns')
    expect(s).toMatch(/data-button="formula" aria-pressed="false"/)
  })

  it('draws a tree switched to its formula as its formula and its symbols, its inputs hidden', () => {
    const s = draw('h', ['h'])
    // KaTeX keeps the LaTeX in its MathML annotation.
    expect(s).toContain('H = \\frac{N \\cdot x_{1}}{p}')
    // No line with the numbers filled in: the "where" list has them.
    expect(s).not.toContain('\\frac{100{,}000')
    // The value is on the badge under the formula, not repeated as a line of its own.
    expect(s).not.toContain('\\approx')
    expect(s).toMatch(/data-button="formula" aria-pressed="true"/)
    const legend = s.slice(s.indexOf('>where<'))
    const at = order(legend, ['where', 'inputs:reach', 'inputs:k', 'inputs:men'])
    expect(at.every((x) => x >= 0)).toBe(true)
    expect([...at].sort((a, b) => a - b)).toEqual(at)
  })

  it('draws only boxes, with no switch, where formulas are not offered (an overview)', () => {
    const s = renderToStaticMarkup(<CalcTreeView result={r.h} ctx={{ ...ctx, formulas: false }} />)
    expect(s).toContain('Handguns')
    expect(s).not.toContain('katex-display')
    expect(s).not.toContain('data-button="formula"')
  })

  it('mixes: one branch as a formula that uses another tree by its symbol, the other as boxes', () => {
    const s = draw('mixed', ['mixed/mixed.1'])
    // The used tree is named in the formula by its symbol, and listed under it with a link to where it is worked out.
    expect(s).toContain('H \\cdot 0.5')
    // Only the symbol links to where it is worked out; its words are plain text.
    const links = [...s.matchAll(/role="button"[^>]*>(.*?)<\/span><\/span><\/span>/g)].map((m) => m[1])
    expect(links.length).toBeGreaterThan(0)
    for (const l of links) expect(l).not.toContain('Handguns')
    expect(s).toMatch(/Handguns: <b>/)
    expect(s).toContain('Handguns')
    expect(draw('h', ['h'])).toContain('data-calc-def="h"')
    expect(s).toContain('As boxes')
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
        unit: 'guns',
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
    evidenceControls: (ids) => ({ leading: <span>[switch {ids.join(',')}]</span>, edit: <span>[pencil {ids.join(',')}]</span> }),
  }
  const draw = (values: Record<string, number>) => renderToStaticMarkup(<CalcTreeView result={evaluateTrees([tree], values).held} ctx={ctx} />)

  it('gives every box that is evidence its switch, and every number of a count its edit', () => {
    const html = draw(v)
    expect(html).toContain('[switch untested]')
    expect(html).toContain('Holds out')
    expect(html).toContain('[edit holdouts]')
    expect(html).toContain('[edit holdouts_total]')
    expect(html).toContain('[input guns]')
  })

  it('places the evidence controls itself: the switch in the box’s top left, the pencil top right beside the formula button', () => {
    const html = draw(v)
    // The shared box puts the switch in its own top-left holder (node-actions), not the top-right one (node-switches).
    const at = html.indexOf('[switch untested]')
    const holder = html.lastIndexOf('node-actions', at)
    expect(holder).toBeGreaterThan(-1)
    expect(html.slice(holder, at)).not.toContain('node-switches')
    // The pencil in the top-right one.
    const pencil = html.indexOf('[pencil untested]')
    expect(html.slice(html.lastIndexOf('class="node-actions', pencil), pencil)).toContain('node-switches')
  })

  it('gives the tree its other title while its evidence is switched off', () => {
    const titled = { ...tree, titleOff: 'Every gun equal' }
    const html = renderToStaticMarkup(<CalcTreeView result={evaluateTrees([titled], { ...v, [offKey('untested')]: 1 }).held} ctx={ctx} />)
    expect(html).toContain('Every gun equal')
    expect(renderToStaticMarkup(<CalcTreeView result={evaluateTrees([titled], v).held} ctx={ctx} />)).not.toContain('Every gun equal')
  })

  it('switched off, the evidence counts as nothing and its switch stays', () => {
    const on = must(evaluateTrees([tree], v).held)
    const off = must(evaluateTrees([tree], { ...v, [offKey('untested')]: 1 }).held)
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

  it('a box puts its switch top left, and its pencil and boxes/formula switch top right, never the other way round', () => {
    const html = renderToStaticMarkup(<TreeNode title="T" leading={<span>[controls]</span>} edit={<span>[pencil]</span>} inside={<span>boxes</span>} formula={<span>formula</span>} displayLabel={(f) => (f ? '[to boxes]' : '[to formula]')} />)
    expect(holderOf(html, '[controls]')).toBe('top left')
    expect(holderOf(html, '[pencil]')).toBe('top right')
    expect(holderOf(html, '[to formula]')).toBe('top right')
    // The pencil first, then the formula button: next to each other.
    expect(html.indexOf('[pencil]')).toBeLessThan(html.indexOf('[to formula]'))
  })

  it('a box with a pencil and no formula still has it top right', () => {
    const html = renderToStaticMarkup(<TreeNode title="T" leading={<span>[controls]</span>} edit={<span>[pencil]</span>} />)
    expect(holderOf(html, '[controls]')).toBe('top left')
    expect(holderOf(html, '[pencil]')).toBe('top right')
  })

  it('a graph gives each node its controls through the box: folded or a leaf, the switch top left and the pencil top right', () => {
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
      format: (r) => String(must(r)),
      chip: () => 'x',
      controls: (r) => ({ leading: <span>[controls {r.node.id}]</span>, edit: <span>[pencil {r.node.id}]</span> }),
      displayLabel: (f) => (f ? '[to boxes]' : '[to formula]'),
    }
    const html = renderToStaticMarkup(<>{graphBlock(graph, gctx).node}</>)
    expect(holderOf(html, '[controls a]')).toBe('top left')
    expect(holderOf(html, '[controls b]')).toBe('top left')
    expect(holderOf(html, '[pencil a]')).toBe('top right')
    expect(holderOf(html, '[pencil b]')).toBe('top right')
    expect(holderOf(html, '[to formula]')).toBe('top right')
  })

  it('a calculation’s evidence box gets the same: the switch top left, the pencil and the tree’s formula switch top right', () => {
    const tree: CalcTree<string> = { id: 't', title: 'T', steps: [{ op: 'beta', title: 'Holds out', evidence: 'e', count: 'k' }] }
    const ctx: ViewContext<string> = { label: (l) => l, format: (x) => String(x), evidenceControls: (ids) => ({ leading: <span>[controls {ids.join()}]</span>, edit: <span>[pencil {ids.join()}]</span> }), displayLabel: (f) => (f ? '[to boxes]' : '[to formula]') }
    const draw = (t: CalcTree<string>) => renderToStaticMarkup(<CalcTreeView result={evaluateTrees([t], { k: 0, k_total: 4 }).t} ctx={ctx} />)
    const html = draw(tree) + renderToStaticMarkup(<NodeTree root={treeNode(evaluateTrees([tree], { k: 0, k_total: 4 }).t, ctx)} folds={showing('all')} />)
    expect(holderOf(html, '[controls e]')).toBe('top left')
    expect(holderOf(html, '[pencil e]')).toBe('top right')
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
    const draw = (t: CalcTree<string>) => renderToStaticMarkup(<CalcTreeView result={evaluateTrees([t], { k: 0, k_total: 4 }).t} ctx={ctx} />)
    const html = draw(tree) + renderToStaticMarkup(<NodeTree root={treeNode(evaluateTrees([tree], { k: 0, k_total: 4 }).t, ctx)} folds={showing('all')} />)
    // The box and the where list both name x and n with what they count.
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
  // Two titled parts, so the calculation has boxes of its own to fold.
  const listed = { title: 'Listed guns', steps: [{ op: 'start' as const, title: 'Listed', value: { input: 'reach' }, unit: 'guns' }] }
  const share = { title: 'Share nearby', steps: [{ op: 'start' as const, title: 'Share', value: 0.5, unit: '' }] }
  const part = { id: 'nearby', title: 'Nearby guns', description: 'Counted from the list', steps: [{ op: 'product' as const, title: 'Both', branches: [listed, share] }] }
  const other = { steps: [{ op: 'start' as const, title: 'Illegal', value: { input: 'illegal' }, unit: 'guns' }] }
  const inline: CalcTree<string> = { id: 'w', title: 'Weight', steps: [{ op: 'product', title: 'Both', branches: [part, other] }] }
  const extracted: CalcTree<string>[] = [
    { ...part },
    { id: 'w', title: 'Weight', steps: [{ op: 'product', title: 'Both', branches: [{ steps: [{ op: 'start', title: 'Nearby guns', value: { ref: 'nearby' }, unit: 'guns' }] }, other] }] },
  ]
  const draw = (r: ReturnType<typeof evaluateTrees<string>>[string], folds?: Folds) =>
    renderToStaticMarkup(<CalcTreeView result={r} ctx={{ ...ctx, formulaWhere: 'where', folds }} />)
  const a = evaluateTrees([inline], values).w
  const b = evaluateTrees(extracted, values).w

  it('starts folded with no settings: its title and value, its inputs button off', () => {
    expect(must(b)).toBe(must(a))
    const s = draw(b)
    expect(s).toContain('Nearby guns')
    expect(s).not.toContain('Listed guns')
    expect(s).toMatch(/data-inputs-of="[^"]*nearby" aria-pressed="false" aria-label="Show the inputs"/)
    // Written inline, the same calculation starts open.
    expect(draw(a)).toContain('Listed guns')
  })

  it('starts open when the view lists it as open', () => {
    expect(draw(b, { open: ['nearby'] })).toContain('Listed guns')
  })

  it('folds a box that is not reused when the view lists it as folded', () => {
    expect(draw(a, { folded: ['nearby'] })).not.toContain('Listed guns')
  })

  it('shows an operator’s chip where the arrow comes into it: open, from its inputs; folded, from the button that shows them', () => {
    const chips = (s: string) => s.split('data-op-chip').length - 1
    expect(chips(draw(b))).toBe(2)
    expect(chips(draw(b, { open: ['nearby'] }))).toBe(2)
  })

  it('has no link line in any box: the calculation itself is drawn', () => {
    const s = draw(b, { open: ['nearby'] })
    expect(s).not.toContain('role="button"')
    expect(s).toContain('Listed guns')
  })
})

describe('two buttons, each on its own', () => {
  // Every combination of inputs shown or hidden and formula shown or hidden, on the same card.
  const draw = (inputs: boolean, formula: boolean) => {
    const folds: GraphFolds = { isOpen: () => inputs, toggle: () => {}, isFormula: () => formula, setFormula: () => {} }
    return renderToStaticMarkup(<NodeTree root={treeNode(results.guns, ctx)} folds={folds} />)
  }
  it.each([
    [false, false],
    [true, false],
    [false, true],
    [true, true],
  ])('inputs %s, formula %s: draws exactly what is on', (inputs, formula) => {
    const s = draw(inputs, formula)
    // The branch's own box (the formula's where list names it too).
    expect(s.includes('data-node="guns/guns.1"')).toBe(inputs)
    expect(s.includes('katex-display')).toBe(formula)
    expect(s).toMatch(new RegExp(`data-button="inputs" data-inputs-of="guns" aria-pressed="${inputs}"`))
    expect(s).toMatch(new RegExp(`data-button="formula" aria-pressed="${formula}"`))
  })
})

describe('evidence on/off button', () => {
  const draw = (on: boolean) => renderToStaticMarkup(<OnOffToggle on={on} onChange={() => {}} labels={{ on: 'Count it', off: 'Dismiss it' }} />)
  it('is neutral, on and off alike: never green or red', () => {
    const { palette } = createTheme()
    for (const s of [draw(true), draw(false)]) {
      expect(s).toContain(`color:${palette.text.secondary};`)
      expect(s).not.toContain(palette.success.main)
      expect(s).not.toContain(palette.error.main)
    }
  })

  it('is one button, pressed when on, labelled with what a click does', () => {
    expect(draw(true).match(/<button/g)?.length).toBe(1)
    expect(draw(true)).toMatch(/aria-pressed="true" aria-label="Dismiss it"/)
    expect(draw(false)).toMatch(/aria-pressed="false" aria-label="Count it"/)
  })
})

describe('an error', () => {
  const marks = (s: string) => (s.match(/data-error="true"/g) ?? []).length
  const draw = (v: Record<string, number>) => renderToStaticMarkup(<CalcTreeView result={evaluateTrees(trees, v, { illegal: { min: 0 } }).guns} ctx={ctx} />)
  it('marks the value of the box it is in and of what that goes into; the other branch is not marked', () => {
    expect(marks(draw(values))).toBe(0)
    expect(marks(draw({ ...values, illegal: -1 }))).toBe(2)
  })
  it('says why on the box where it went wrong, and only that there is an error in what that goes into', () => {
    const r = evaluateTrees(trees, { ...values, illegal: -1 }, { illegal: { min: 0 } }).guns
    const s = renderToStaticMarkup(<CalcTreeView result={r} ctx={{ ...ctx, error: (e) => `why:${e.kind}`, passedOn: () => 'passed on' }} />)
    expect(s.match(/why:outOfRange/g)).toHaveLength(1)
    expect(s.match(/passed on/g)).toHaveLength(1)
    expect(s.indexOf('why:outOfRange')).toBeLessThan(s.indexOf('passed on'))
  })
  it('a value that is only missing is a gap, not marked as an error', () => {
    expect(marks(draw({ ...values, illegal: NaN }))).toBe(0)
  })
})
