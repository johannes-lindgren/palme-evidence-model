import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactNode } from 'react'
import { ExpandAllContext, ShowFormulasContext } from '@repo/calc-view'
import { EvidenceSwitchContext, ParamsEditContext } from './components/evidenceSwitch'
import { SetValueContext } from './components/setValue'
import { I18nContext, makeI18n } from './i18n'
import { handoverModel as model } from './model/handover'
import { evaluate, valuesOf } from './model/bayes'
import { likelihoodId } from './model/ast'
import { inputsUsed as personInputs } from './model/personGraph'
import { inputsUsed } from '@repo/calc'
import type { EvidenceItem } from './model/types'
import PersonTree from './components/PersonTree'
import FactsSection from './components/FactsSection'
import ModelOverview from './components/ModelOverview'
import { EvidenceCard } from './components/EvidenceList'
import { EQUATION } from './data/equation'

/**
 * Every view of the app drawn at once, with every box open, and every box in it checked against the rules the
 * shared box (calc-view's TreeNode) keeps. A view that draws a box of its own, or a box that lacks a control,
 * fails here, whichever view it is in.
 */

interface El {
  tag: string
  attrs: string
  children: (El | string)[]
  parent?: El
}

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'])

/** React's static markup as a tree of elements. */
function parse(html: string): El {
  const root: El = { tag: 'root', attrs: '', children: [] }
  let cur = root
  for (const m of html.matchAll(/<(\/?)([a-zA-Z][\w:-]*)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>|([^<]+)/g)) {
    if (m[5] !== undefined) {
      cur.children.push(m[5])
      continue
    }
    if (m[1]) {
      while (cur.parent && cur.tag !== m[2]) cur = cur.parent
      if (cur.parent) cur = cur.parent
      continue
    }
    const el: El = { tag: m[2], attrs: m[3], children: [], parent: cur }
    cur.children.push(el)
    if (!m[4] && !VOID.has(m[2])) cur = el
  }
  return root
}

const attr = (e: El, name: string) => e.attrs.match(new RegExp(`(?:^|\\s)${name}(?:="([^"]*)")?(?=\\s|$)`))
const has = (e: El, name: string) => !!attr(e, name)
const val = (e: El, name: string) => attr(e, name)?.[1]
const elements = (e: El): El[] => e.children.flatMap((c) => (typeof c === 'string' ? [] : [c, ...elements(c)]))
const text = (e: El): string =>
  e.children
    .map((c) => (typeof c === 'string' ? c : text(c)))
    .join(' ')
    .replace(/&#x27;|&#39;/g, '’')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()
const ancestors = (e: El): El[] => (e.parent ? [e.parent, ...ancestors(e.parent)] : [])
const isCard = (e: El) => has(e, 'data-calc-node') && val(e, 'data-calc-node') !== 'bare'
/** A box that folds and switches between boxes and a formula: what it holds is covered. */
const full = (e: El) => isCard(e) && val(e, 'data-fold') === '1' && val(e, 'data-switch') === '1'
/**
 * What is drawn above the box a link is in, with every box open: in the fork the box joins, every box in a branch, by
 * its node and by the calculation it is. Worked out once per fork.
 */
const above = new Map<El, Set<string>>()
function drawnAbove(link: El): Set<string> {
  const join = ancestors(link).find((x) => has(x, 'data-fork-join'))
  const fork = join && ancestors(join).find((x) => has(x, 'data-fork'))
  if (!join || !fork) return new Set()
  if (!above.has(fork)) {
    const ids = new Set<string>()
    const walk = (e: El) => {
      if (e === join) return
      for (const name of ['data-node', 'data-calc-def']) if (has(e, name)) ids.add(val(e, name)!)
      for (const c of e.children) if (typeof c !== 'string') walk(c)
    }
    walk(fork)
    above.set(fork, ids)
  }
  return above.get(fork)!
}

/** A box's name, for the report: its title, or the start of its text. */
const nameOf = (e: El) => text(elements(e).find((x) => x.tag === 'p') ?? e).slice(0, 70)


const values = valuesOf(model)
/** A text of the model in English, as the views here are drawn. */
const en = makeI18n('en', () => {}).t

/**
 * Drawn as the app draws it: a piece of evidence can be opened and switched, every pencil has the parameters to open,
 * and a value can be typed in where it is written. `formulas`: every box also shows its formula.
 */
function draw(node: ReactNode, formulas = false) {
  return renderToStaticMarkup(
    <I18nContext value={makeI18n('en', () => {})}>
      <EvidenceSwitchContext value={{ off: new Set(), switchOff: () => {}, open: () => {} }}>
        <ParamsEditContext value={{ inputs: model.inputs, values, onChange: () => {} }}>
          <SetValueContext value={() => {}}>
            <ShowFormulasContext value={formulas}>
              <ExpandAllContext value={true}>{node}</ExpandAllContext>
            </ShowFormulasContext>
          </SetValueContext>
        </ParamsEditContext>
      </EvidenceSwitchContext>
    </I18nContext>,
  )
}
const counted = (i: EvidenceItem) => !!i.counted
const all = new Set(model.items.filter(counted).map((i) => i.id))
const result = evaluate(model, values, all)
const noop = () => {}
const suspects = ['andersson', 'engstrom', 'pettersson']

/** Each view, by name: the parts of the page that draw calculations. The evidence dialog is drawn per counted item. */
const views: [string, ReactNode, boolean][] = [
  ...suspects.map((s): [string, ReactNode, boolean] => [`${s}'s tree`, <PersonTree model={model} result={result} full={result} off={new Set()} hypId={`${s}_alone`} values={values} onChange={noop} />, true]),
  ['shared calculations', <FactsSection model={model} values={values} />, true],
  ['how the model works', <ModelOverview />, true],
  ...model.items
    .filter(counted)
    .map((i): [string, ReactNode, boolean] => [`evidence dialog: ${i.id}`, <EvidenceCard item={i} props={{ model, full: result, hyps: ['andersson_alone'], values, onChange: noop, enabled: all}} />, false]),
]

/** What breaks the rules in one view. `calcOnly`: the whole view is calculation, so every card, formula and button must be the shared box's. */
function check(name: string, html: string, calcOnly: boolean): string[] {
  const els = elements(parse(html))
  const found: string[] = []
  for (const e of els) {
    // 1. A box with inputs, inside it or above it (a fork's join), folds and switches to a formula, itself or a box around it.
    if (isCard(e) && val(e, 'data-inputs') === 'inside' && !full(e) && !ancestors(e).some(full))
      found.push(`${name}: box with inputs inside, no fold or formula switch: "${nameOf(e)}"`)
    // Every node is joined: its inputs are drawn above its card, which closes (the inputs go) and switches to a
    // formula itself. No box holds other boxes inside it.
    if (has(e, 'data-fork-join')) {
      const join = elements(e).find((x) => has(x, 'data-calc-node'))
      if (join && !full(join)) found.push(`${name}: box with inputs above it, no fold or formula switch: "${nameOf(join)}"`)
    }
    // A card with inputs above it shows the operation that works its value out; one without would only pass its input on.
    if (isCard(e) && val(e, 'data-inputs') === 'above' && !elements(e).some((x) => has(x, 'data-op-chip')))
      found.push(`${name}: card that only passes its input on: "${nameOf(e)}"`)
    if (isCard(e) && ancestors(e).some(isCard)) found.push(`${name}: box inside another box: "${nameOf(e)}" in "${nameOf(ancestors(e).find(isCard)!)}"`)
    // 0. One drawing: every box is drawn by it (NodeView marks each with its node), none by a view of its own.
    if (has(e, 'data-calc-node') && !has(e, 'data-node') && !ancestors(e).some((x) => has(x, 'data-calc-legend')))
      found.push(`${name}: box drawn outside the one drawing: "${nameOf(e)}"`)
    // 2. Cards, formulas and buttons are the shared box's own.
    // The legend is calc-view's own key to the boxes, so its sample chips and button count as the shared box's.
    // So is the arrow into a box, with the button on it that shows the box's inputs and hides them again.
    const ours = (x: El) => isCard(x) || has(x, 'data-calc-legend') || has(x, 'data-inputs-arrow')
    const inBox = () => ours(e) || ancestors(e).some(ours)
    if (calcOnly && / class="[^"]*MuiPaper-root/.test(' ' + e.attrs) && !inBox() && !isCard(e)) found.push(`${name}: card drawn outside the shared box: "${text(e).slice(0, 70)}"`)
    if (calcOnly && / class="katex"/.test(' ' + e.attrs) && !inBox()) found.push(`${name}: maths drawn outside the shared box: "${text(e).slice(0, 40)}"`)
    if (calcOnly && e.tag === 'button' && !inBox()) found.push(`${name}: control drawn outside the shared box: "${val(e, 'aria-label') ?? text(e).slice(0, 40)}"`)
    // 3. A value is on the arrow below its box, never in the box's corner (where its controls go).
    if (has(e, 'data-side-corner')) found.push(`${name}: value in a box's corner, not on its arrow: "${text(e).slice(0, 40)}" in "${nameOf(ancestors(e).find(isCard) ?? e)}"`)
    // 5. A box's buttons: one on/off button for its formula when it offers one; no chevron, no three-way switch. Its
    // inputs, drawn above it, fold by one button on the arrow into it (a chevron, up folded, down open), not on the box.
    if (isCard(e)) {
      const own = elements(e).filter((x) => x !== e && ancestors(x).find(isCard) === e && x.tag === 'button')
      const kinds = own.map((x) => val(x, 'data-button')).filter((k) => k === 'inputs' || k === 'formula')
      const want = [...(val(e, 'data-inputs') === 'inside' ? ['inputs'] : []), ...(val(e, 'data-switch') === '1' ? ['formula'] : [])]
      if (kinds.join() !== want.join()) found.push(`${name}: box whose buttons are not one for its formula: "${nameOf(e)}"`)
      if (val(e, 'data-inputs') === 'above') {
        const toggles = els.filter((x) => val(x, 'data-inputs-of') === val(e, 'data-node'))
        if (toggles.length !== 1) found.push(`${name}: box with inputs above it and ${toggles.length} buttons to fold them: "${nameOf(e)}"`)
        else if (!ancestors(toggles[0]).some((x) => has(x, 'data-inputs-arrow'))) found.push(`${name}: box whose inputs button is not on the arrow into it: "${nameOf(e)}"`)
      }
      // Every formula is off at first: a reader switches it on.
      if (own.some((x) => val(x, 'data-button') === 'formula' && val(x, 'aria-pressed') === 'true')) found.push(`${name}: formula shown at first: "${nameOf(e)}"`)
      if (own.some((x) => has(x, 'aria-expanded'))) found.push(`${name}: box with a chevron: "${nameOf(e)}"`)
    }
    // 4. Descriptions are words: no equations.
    if (has(e, 'data-description') && EQUATION.test(text(e))) found.push(`${name}: equation in a description: "${text(e).slice(0, 90)}"`)
  }
  return found
}

/**
 * What breaks the rules of a formula in one view, drawn with every box showing its formula (they are off at first,
 * so the view as it starts has none to check).
 */
function checkFormulas(name: string, html: string): string[] {
  const found: string[] = []
  for (const e of elements(parse(html))) {
    // 7. Under a formula, every symbol that stands for a number is a field to type the number in, or a link to the box
    // the number is worked out in. Only a list of data is neither.
    if (val(e, 'data-formula-row') === 'value' && !elements(e).some((x) => x.tag === 'input' || has(x, 'data-ref')))
      found.push(`${name}: a value under a formula that can neither be typed in nor opened: "${text(e).slice(0, 70)}" in "${nameOf(ancestors(e).find(isCard) ?? e)}"`)
    // 8. A link under a formula names a box that the formula's own box is worked out from: one drawn above it, which
    // the link opens and goes to. A link to anything else would have nowhere to go.
    if (has(e, 'data-ref') && !drawnAbove(e).has(val(e, 'data-ref')!))
      found.push(`${name}: a link under a formula to "${val(e, 'data-ref')}", which is not drawn above its box "${nameOf(ancestors(e).find(isCard) ?? e)}"`)
  }
  return found
}

/**
 * Boxes that end an arrow in a suspect's tree although the model works their value out from parameters. A likelihood
 * (his own, or the reference case's it is compared with) is one of the model's calculations: its box is that
 * calculation, with its boxes above it or its parameters to type in. It ends the arrow with nothing to type only when
 * the calculation is one given number.
 */
function checkEnds(name: string, html: string): string[] {
  const found: string[] = []
  for (const e of elements(parse(html))) {
    if (!isCard(e) || val(e, 'data-inputs') !== 'none' || elements(e).some((x) => x.tag === 'input')) continue
    const m = val(e, 'data-node')?.match(/^(likelihood|reference):([^:]+):([^:./]+)$/)
    if (!m) continue
    const tree = result.trees[likelihoodId(m[2], m[1] === 'reference' ? model.reference! : m[3])]
    const params = [...inputsUsed(tree)]
    if (params.length > 0 || tree.steps.length > 1) found.push(`${name}: "${nameOf(e)}" (${val(e, 'data-node')}) ends the arrow, but is worked out from ${params.join(', ') || `${tree.steps.length} steps`}`)
  }
  return found
}

/**
 * Numbers typed in where arrows come in. A value that is given (a parameter) is a box of its own: the arrows end at
 * it, and it is where its number is typed in. A box with boxes above it is worked out from them, and holds no number
 * of its own in the box drawing (its formula, when shown, writes the same numbers out).
 */
function checkGiven(name: string, html: string): string[] {
  const found: string[] = []
  for (const e of elements(parse(html))) {
    if (e.tag !== 'input') continue
    const card = ancestors(e).find(isCard)
    if (card && val(card, 'data-inputs') !== 'none') found.push(`${name}: "${nameOf(card)}" (${val(card, 'data-node')}) has boxes above it and a number typed in it: ${val(e, 'aria-label')}`)
  }
  return found
}

/** Each view's markup, drawn once (drawing them all takes seconds) and shared by the tests. */
let drawn: [string, string, boolean][] | undefined
const drawAll = () => (drawn ??= views.map(([name, node, calcOnly]) => [name, draw(node), calcOnly]))

describe('every view', () => {
  it('draws boxes', { timeout: 120_000 }, () => {
    for (const [name, html] of drawAll().slice(0, 5)) expect(html, name).toContain('data-calc-node')
    // Forks are drawn, so the rule for their joins is checked; every box is a node of the one drawing.
    const html = drawAll().map(([, h]) => h).join('')
    expect(html).toContain('data-fork-join')
    expect(html).toContain('data-node=')
  })

  it('every box worked out from inputs has a pencil that opens it, fully open too', { timeout: 120_000 }, () => {
    const pencil = (e: El) => e.tag === 'button' && ['Edit this box', 'Edit'].includes(val(e, 'aria-label') ?? '')
    const found: string[] = []
    let seen = 0
    for (const [name, html, calcOnly] of drawAll()) {
      if (!calcOnly) continue
      for (const card of elements(parse(html))) {
        if (val(card, 'data-calc-node') !== 'operation' && val(card, 'data-calc-node') !== 'bare') continue
        seen++
        if (!elements(card).some((b) => pencil(b) && ancestors(b).find((x) => has(x, 'data-calc-node')) === card)) found.push(`${name}: "${nameOf(card)}" (${val(card, 'data-node')})`)
      }
    }
    expect(seen).toBeGreaterThan(500)
    expect([...new Set(found)]).toEqual([])
  })

  it('every chip is a standard operator or a plain f: none names its inputs by letters (a · b ÷ c)', { timeout: 120_000 }, () => {
    // What a chip says, as its LaTeX (KaTeX keeps it in an annotation), or its text.
    const said = (chip: El) => {
      const tex = elements(chip).find((x) => x.tag === 'annotation')
      return (tex ? text(tex) : text(chip)).replace(/&amp;/g, '&').trim()
    }
    const chips = new Map<string, string>()
    for (const [name, html] of drawAll()) {
      for (const chip of elements(parse(html)).filter((e) => has(e, 'data-op-chip'))) {
        const s = said(chip)
        if (!chips.has(s)) chips.set(s, `${name}: "${nameOf(ancestors(chip).find((x) => has(x, 'data-calc-node')) ?? chip)}"`)
      }
    }
    // Drawn: standard operators and f, so the rule has something to check.
    expect(chips.has('f')).toBe(true)
    expect(chips.size).toBeGreaterThan(5)
    // A letter for an input: what is left once operator names (\div, \mathrm{Beta}) are taken out. Only one x may
    // stay, the one value coming in on the arrow (x̄, x²), as the legend says (never x ÷ x); a whole chip f is a formula
    // of its own.
    const letters = (tex: string) => tex.replace(/\\(mathrm|mathbb|operatorname)\{[^}]*\}/g, '').replace(/\\[a-zA-Z]+/g, '').match(/[a-zA-Z]/g) ?? []
    const named = [...chips].filter(([tex]) => tex !== 'f' && (letters(tex).length > 1 || letters(tex).some((l) => l !== 'x')))
    expect(named.map(([tex, at]) => `${tex}  (${at})`)).toEqual([])
  })

  it('a number you can type in looks it: its badge, and only such a badge, has a pencil', { timeout: 120_000 }, () => {
    let typed = 0
    const wrong: string[] = []
    for (const [name, html] of drawAll()) {
      // The legend's sample of one is only a picture of it.
      for (const badge of elements(parse(html)).filter((e) => has(e, 'data-value-badge') && !ancestors(e).some((x) => has(x, 'data-calc-legend')))) {
        const field = elements(badge).some((x) => x !== badge && x.tag === 'input')
        const marked = has(badge, 'data-editable') && elements(badge).some((x) => has(x, 'data-badge-pencil'))
        if (field) typed++
        if (field !== marked) wrong.push(`${name}: "${text(badge).trim()}" ${field ? 'can be typed in but is not marked' : 'is marked but cannot be typed in'}`)
      }
    }
    expect(typed).toBeGreaterThan(50)
    expect([...new Set(wrong)]).toEqual([])
  })

  it('keeps the rules of the shared box in every box', { timeout: 120_000 }, () => {
    const found = [...new Set(drawAll().flatMap(([name, html, calcOnly]) => check(name, html, calcOnly)))]
    expect(found).toEqual([])
  })

  it('no likelihood ends an arrow while the model works it out from parameters', { timeout: 120_000 }, () => {
    const trees = drawAll().filter(([name]) => name.endsWith('’s tree') || name.endsWith("'s tree"))
    expect(trees).toHaveLength(suspects.length)
    const html = trees.map(([, h]) => h).join('')
    // Both kinds are drawn, so the rule has something to check: a likelihood that opens, and one that is a given number.
    expect(/data-node="reference:[^"]*"[^>]*data-inputs="above"/.test(html) || /data-inputs="above"[^>]*data-node="reference:/.test(html)).toBe(true)
    expect(/data-node="reference:[^"]*"[^>]*data-inputs="none"/.test(html) || /data-inputs="none"[^>]*data-node="reference:/.test(html)).toBe(true)
    const found = [...new Set(trees.flatMap(([name, h]) => checkEnds(name, h)))]
    expect(found).toEqual([])
  })

  it('a number is typed in where the arrows end: no box that is worked out from boxes above it holds one', { timeout: 120_000 }, () => {
    const html = drawAll().map(([, h]) => h).join('')
    // Parameters are drawn as boxes of their own, so the rule has something to check.
    expect((html.match(/data-node="[^"]*\/input:[^"]*"/g) ?? []).length).toBeGreaterThan(300)
    const found = [...new Set(drawAll().flatMap(([name, h]) => checkGiven(name, h)))]
    expect(found).toEqual([])
  })

  it('every suspect’s tree is the same calculation: fully open they draw the same boxes, and differ only at the root', { timeout: 120_000 }, () => {
    // A suspect's page holds no drawing of its own: which case is asked about (the root, his weight over all cases
    // together), and which boxes start open. Every weight and all cases together are every tree's. His own weight is
    // drawn twice, on top of his fraction and again in all cases together: the same boxes, the second time under it.
    const atRoot = /^posterior:/
    const again = /^total\//
    const boxes = (html: string) => elements(parse(html)).filter((e) => has(e, 'data-node')).map((e) => val(e, 'data-node')!)
    const [first, ...rest] = drawAll()
      .slice(0, suspects.length)
      .map(([, html]) => boxes(html))
    const shared = (keys: string[]) => [...new Set(keys.filter((k) => !atRoot.test(k)).map((k) => k.replace(again, '')))].sort()
    expect(shared(first).length).toBeGreaterThan(300)
    // No key is used twice in a tree, so a box's key is its place in the drawing.
    expect(new Set(first).size).toBe(first.length)
    for (const other of rest) expect(shared(other)).toEqual(shared(first))
    for (const keys of [first, ...rest]) {
      // What differs is the root alone: his weight over all cases together.
      expect(keys.filter((k) => atRoot.test(k))).toHaveLength(1)
      // The second drawing of his weight is the first one's boxes, no more.
      const second = keys.filter((k) => again.test(k)).map((k) => k.replace(again, ''))
      expect(second.length).toBeGreaterThan(10)
      expect(second.filter((k) => !keys.includes(k))).toEqual([])
    }
  })

  it('every parameter a suspect’s probability depends on can be typed in somewhere in his tree', { timeout: 120_000 }, () => {
    const enabled = new Set(result.items.map((i) => i.id))
    drawAll()
      .slice(0, suspects.length)
      .forEach(([name, html], n) => {
        const typed = new Set(elements(parse(html)).filter((e) => e.tag === 'input').map((e) => val(e, 'aria-label')?.replace(/&#x27;|&#39;/g, '’').replace(/&quot;/g, '"').replace(/&amp;/g, '&')))
        const used = personInputs(model, values, enabled, `${suspects[n]}_alone`)
        expect(used.length).toBeGreaterThan(20)
        const missing = used.filter((i) => !typed.has(en(i.label))).map((i) => i.id)
        expect(missing, name).toEqual([])
      })
  })

  it('under every formula, each value can be typed in or opens the box it is worked out in', { timeout: 120_000 }, () => {
    const shown = views.map(([name, node]): [string, string] => [name, draw(node, true)])
    // Formulas, their rows of each kind and their links are drawn, so the rules have something to check.
    const html = shown.map(([, h]) => h).join('')
    for (const mark of ['data-formula-row="value"', 'data-formula-row="data"', 'data-ref=', 'data-fork=', '<input']) expect(html.includes(mark), mark).toBe(true)
    const found = [...new Set(shown.flatMap(([name, h]) => checkFormulas(name, h)))]
    expect(found).toEqual([])
  })
})
