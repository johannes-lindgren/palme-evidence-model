// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState, type ReactNode } from 'react'
import { paramsOf, resolve, totalOf } from '@repo/calc'
import { I18nContext, makeI18n } from '../i18n'
import { handoverModel as model } from '../model/handover'
import { evaluate, modelResults, valuesOf } from '../model/bayes'
import { personGraphResult, plainWords } from '../model/personGraph'
import { graphNodes, type ChainResult, type GraphResult } from '@repo/calc'
import { EditParams, ParamsEditContext } from './evidenceSwitch'
import FactsSection from './FactsSection'
import ParamsCard from './ParamsCard'
import PersonTree from './PersonTree'
import { SetValueContext } from './setValue'
import type { Values } from '../model/types'

/**
 * A box's pencil opens the box itself: the same card, with its formula, and under it every parameter the box depends
 * on: first those that go straight into it, then those of each box above it, the nearest first, each listed once. An
 * edit there changes the value everywhere.
 */

afterEach(cleanup)

const values = valuesOf(model)
const results = modelResults(model, values)
const label = (l: unknown) => (typeof l === 'string' ? l : (l as { en: string }).en)
const PENCIL = 'Edit this box'

/** The names of the fields for these parameters: a share counted as x of n is one row, its x and its n. */
const fieldsFor = (ids: string[]) =>
  model.inputs
    .filter((i) => ids.includes(i.id) || (i.total !== undefined && ids.includes(totalOf(i.id))))
    .flatMap((i) => (i.total !== undefined ? [label(i.label), `${label(i.label)}: of`] : [label(i.label)]))
    .sort()

/** A box of a calculation: the parameters written in it, and all it depends on through the boxes that go into it. */
const boxOf = (treeId: string, boxId = treeId) => {
  const res = resolve(results[treeId], label)
  const own = res.boxes[boxId].inputs.filter((k) => k.startsWith('input:')).map((k) => k.slice(6))
  return { own, all: paramsOf(res, boxId), title: res.boxes[boxId].title! }
}

function App({ children, seen = () => {} }: { children: (v: Values) => ReactNode; seen?: (v: Values) => void }) {
  const [v, setV] = useState<Values>(values)
  const onChange = (id: string, x: number) => {
    const next = { ...v, [id]: x } as Values
    setV(next)
    seen(next)
  }
  return (
    <I18nContext value={makeI18n('en', () => {})}>
      <ParamsEditContext value={{ inputs: model.inputs, values: v, onChange }}>
        <SetValueContext value={onChange}>{children(v)}</SetValueContext>
      </ParamsEditContext>
    </I18nContext>
  )
}

const facts = (seen?: (v: Values) => void) => render(<App seen={seen}>{(v) => <FactsSection model={model} values={v} />}</App>)
const cardOf = (key: string) => document.querySelector<HTMLElement>(`[data-node="${key}"]`)!
const open = async (key: string, name = PENCIL) => {
  await userEvent.click(within(cardOf(key)).getAllByRole('button', { name })[0])
  return screen.getByRole('dialog')
}
/** Closes the open dialog, and waits until it is gone (the page behind it can be used again). */
const close = async () => {
  await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Close' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
}
/** The fields under the opened card, top to bottom: the numbers that can be changed there. */
const fieldOrder = (dialog: HTMLElement, within_ = '[data-params-list]') => {
  const list = dialog.querySelector<HTMLElement>(within_)
  return list ? within(list).getAllByRole('textbox').map((x) => x.getAttribute('aria-label')!) : []
}
const fields = (dialog: HTMLElement) => fieldOrder(dialog).sort()
/** Those that go straight into the box itself, listed first under "Into this box". */
const straightIn = (dialog: HTMLElement) => fieldOrder(dialog, '[data-param-group=""]')
/** The headings over the groups, top to bottom. */
const headings = (dialog: HTMLElement) => [...dialog.querySelectorAll('[data-param-group-title]')].map((h) => h.textContent!)
/** No number is listed twice. */
const once = (xs: string[]) => expect(xs.filter((x, i) => xs.indexOf(x) !== i)).toEqual([])

describe('the pencil of a box', () => {
  it('opens the box itself: its card, with its formula', async () => {
    facts()
    const { title } = boxOf('illegal_357_per_man')
    expect(screen.queryByRole('dialog')).toBeNull()
    const dialog = await open('illegal_357_per_man')
    const card = dialog.querySelector<HTMLElement>('[data-opened-card="illegal_357_per_man"] [data-node="illegal_357_per_man"]')!
    expect(card).not.toBeNull()
    expect(within(card).getByText(title)).toBeTruthy()
    // Its formula shows at first, its inputs are folded: one click away.
    expect(card.querySelector('.katex')).not.toBeNull()
    expect(within(card).getByRole('button', { name: 'Hide the formula' })).toBeTruthy()
    // At the tail of the short arrow into it.
    expect(within(dialog).getByRole('button', { name: 'Show the inputs' }).getAttribute('data-inputs-of')).toBe('illegal_357_per_man')
    expect(dialog.querySelectorAll('[data-calc-node]').length).toBe(1)
  })

  it('lists every parameter the box depends on: those that go straight into it first, then by the box they go into', async () => {
    facts()
    const { own, all } = boxOf('illegal_357_per_man')
    // The box reads one parameter itself, and depends on more through the calculation it uses.
    expect(own).toEqual(['men_stockholm'])
    expect(all.length).toBeGreaterThan(own.length)
    const dialog = await open('illegal_357_per_man')
    expect(fields(dialog)).toEqual(fieldsFor(all))
    expect(straightIn(dialog).sort()).toEqual(fieldsFor(own))
    const [first, ...rest] = headings(dialog)
    expect(first).toBe('Into this box')
    // The others are under the box they go into, by its title.
    expect(rest.length).toBeGreaterThan(0)
    for (const h of rest) expect(h).toMatch(/^Into \S/)
    expect(rest).toContain(`Into ${boxOf('illegal_357_per_man', 'illegal_357s').title}`)
  })

  it('does so for every box of the shared calculations, each number once', { timeout: 60_000 }, async () => {
    facts()
    const boxes = model.facts!.flatMap((s) => s.trees).map((t) => t.id)
    let deep = 0
    for (const id of boxes) {
      const pencil = within(cardOf(id)).queryAllByRole('button', { name: PENCIL })[0]
      if (!pencil) continue
      const { own, all } = boxOf(id)
      const dialog = await open(id)
      expect(dialog.querySelector(`[data-opened-card="${id}"]`), id).not.toBeNull()
      // Every parameter the calculation says it depends on, and no other.
      expect(fields(dialog), id).toEqual(fieldsFor(all))
      once(fieldOrder(dialog))
      // Those that go straight in come first; a box with none starts with the boxes above it.
      expect(straightIn(dialog).sort(), id).toEqual(fieldsFor(own))
      expect(headings(dialog)[0] === 'Into this box', id).toBe(own.length > 0)
      once(headings(dialog))
      if (headings(dialog).length > 1) deep++
      await close()
    }
    expect(deep).toBeGreaterThan(3)
  })

  it('lists those that go straight in in the order the box’s formula reads them', async () => {
    facts()
    const { own } = boxOf('plot')
    // Not the order of the model's list of parameters, which has the plots after all the attacks.
    expect(own).toEqual(['leader_attacks_plots', 'leader_attacks'])
    expect(model.inputs.findIndex((i) => i.id === own[0])).toBeGreaterThan(model.inputs.findIndex((i) => i.id === own[1]))
    expect(straightIn(await open('plot'))).toEqual(own.map((id) => label(model.inputs.find((i) => i.id === id)!.label)))
  })

  it('has no pencil of its own once opened; its inputs, shown, have theirs', async () => {
    facts()
    const dialog = await open('illegal_357_per_man')
    expect(within(dialog).queryByRole('button', { name: PENCIL })).toBeNull()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Show the inputs' }))
    const input = dialog.querySelector<HTMLElement>('[data-node="illegal_357_per_man/illegal_357s"]')!
    expect(input).not.toBeNull()
    // The input's pencil opens the input, with what it depends on.
    await userEvent.click(within(input).getByRole('button', { name: PENCIL }))
    const inner = document.querySelector<HTMLElement>('[data-opened-card="illegal_357_per_man/illegal_357s"]')!.closest<HTMLElement>('[role="dialog"]')!
    const { own, all } = boxOf('illegal_357_per_man', 'illegal_357s')
    expect(fields(inner)).toEqual(fieldsFor(all))
    expect(straightIn(inner).sort()).toEqual(fieldsFor(own))
  })

  it('changes the value everywhere when one is typed in', async () => {
    let last: Values | undefined
    facts((v) => (last = v))
    const dialog = await open('people')
    const name = label(model.inputs.find((i) => i.id === 'people_within_reach')!.label)
    const field = within(dialog.querySelector<HTMLElement>('[data-params-list]')!).getByRole('textbox', { name })
    await userEvent.type(field, '200000', { initialSelectionStart: 0, initialSelectionEnd: (field as HTMLInputElement).value.length })
    expect(last?.people_within_reach).toBe(200000)
    // The opened card and the page's card are worked out again: 200,000 people, half of them men.
    expect(dialog.textContent).toContain('100,000 people')
    expect(cardOf('people').closest('[data-calc-backdrop]')!.textContent).toContain('100,000 people')
  })

  it('is drawn for a box that depends on no parameter too: it still opens the box', () => {
    render(<App>{() => <EditParams ids={[]} title="No parameters" />}</App>)
    expect(screen.getByRole('button', { name: PENCIL })).toBeTruthy()
  })
})

describe('the edit button of the Parameters card', () => {
  it('is an outlined Edit button under the title, not a pencil in the corner', () => {
    render(<App>{() => <ParamsCard title="Parameters" description="What it depends on." ids={['share_men']} />}</App>)
    const b = within(cardOf('parameters')).getByRole('button', { name: 'Edit' })
    expect(b.className).toContain('MuiButton-outlined')
    expect(b.closest('.node-actions')).toBeNull()
    expect(within(cardOf('parameters')).queryByRole('button', { name: PENCIL })).toBeNull()
  })

  it('opens the card with all of its parameters: they all go straight into it', async () => {
    // One of them a share counted as x of n: one row, its x and its n.
    const ids = ['people_within_reach', 'share_men', 'innocent_holdouts']
    expect(model.inputs.find((i) => i.id === 'innocent_holdouts')!.total).toBeDefined()
    render(<App>{() => <ParamsCard title="Parameters" description="What it depends on." ids={ids} scenario={<span>the scenario picker</span>} />}</App>)
    const dialog = await open('parameters', 'Edit')
    expect(dialog.querySelector('[data-opened-card="parameters"] [data-node="parameters"]')).not.toBeNull()
    expect(within(dialog).getByText('the scenario picker')).toBeTruthy()
    expect(fields(dialog)).toEqual(fieldsFor(ids))
    expect(headings(dialog)).toEqual(['Into this box'])
  })
})

describe('the pencils of a suspect’s tree', () => {
  const all = new Set(model.items.filter((i) => i.counted).map((i) => i.id))
  const tree = () =>
    render(
      <App>
        {(v) => {
          const result = evaluate(model, v, all)
          return <PersonTree model={model} result={result} full={result} off={new Set()} hypId="andersson_alone" values={v} onChange={() => {}} />
        }}
      </App>,
    )

  it('list every parameter the box depends on, each once, by the box it goes into', { timeout: 60_000 }, async () => {
    tree()
    // What each node of his graph depends on: every parameter of each calculation it and its inputs use, resolved
    // into boxes as they are drawn (a guard that counts a piece as ×1 until all its numbers are set is not a box).
    const result = evaluate(model, values, all)
    const graph = personGraphResult(model, result, 'andersson_alone', plainWords(model))
    const nodes = new Map(graphNodes(graph).map((r) => [r.node.id, r]))
    const dependsOn = (r: GraphResult<unknown>) =>
      graphNodes(r).flatMap((x) => {
        const t = x.node.ref !== undefined ? (result.trees[x.node.ref] as ChainResult<unknown> | undefined) : undefined
        if (!t) return []
        const res = resolve(t, label, t.chain.id ?? x.node.ref)
        return paramsOf(res, res.root)
      })
    const keys = [...document.querySelectorAll<HTMLElement>('[data-node]')]
      .filter((c) => nodes.has(c.dataset.node!) && within(c).queryAllByRole('button', { name: PENCIL }).length > 0)
      .map((c) => c.dataset.node!)
    // His starting probability, his weight, all cases together, Bayes' rule (his weight over all cases together).
    expect(keys.length).toBeGreaterThan(3)
    expect(keys).toContain('posterior:andersson_alone')
    expect(keys).toContain('total')
    for (const key of keys) {
      const dialog = await open(key)
      const card = dialog.querySelector<HTMLElement>(`[data-opened-card="${key}"] [data-node="${key}"]`)!
      expect(card, key).not.toBeNull()
      expect(card.querySelector('.katex'), key).not.toBeNull()
      expect(fields(dialog), key).toEqual(fieldsFor(dependsOn(nodes.get(key)!)))
      once(fieldOrder(dialog))
      once(headings(dialog))
      await close()
    }
  })

  it('alternate a light grey on every other row of numbers, across the groups', async () => {
    tree()
    const dialog = await open('posterior:andersson_alone')
    const shades = [...dialog.querySelectorAll('[data-param-row]')].map((r) => r.getAttribute('data-shaded'))
    expect(shades.length).toBeGreaterThan(20)
    expect(shades).toEqual(shades.map((_, n) => (n % 2 === 1 ? '1' : '0')))
  })

  it('open the reasoning behind a number from the chevron at the end of its row, on every row with reasoning and no other', async () => {
    tree()
    const dialog = await open('posterior:andersson_alone')
    const rows = [...dialog.querySelectorAll<HTMLElement>('[data-param-row]')]
    const inputOf = (row: HTMLElement) => model.inputs.find((i) => i.id === row.dataset.paramRow)!
    const button = (row: HTMLElement) => row.querySelector<HTMLElement>('[data-button="reasoning"]')
    expect(rows.length).toBeGreaterThan(20)
    for (const row of rows) expect(!!button(row), row.dataset.paramRow).toBe(!!inputOf(row).reasoning)
    const withReasoning = rows.filter((r) => inputOf(r).reasoning)
    expect(withReasoning.map((r) => r.dataset.paramRow)).toEqual(expect.arrayContaining(['licensed_357_stockholm', 'illegal_guns_sweden']))
    // Folded at first: no reasoning shows until its row is opened.
    expect(dialog.querySelector('[data-reasoning]')).toBeNull()
    const row = rows.find((r) => r.dataset.paramRow === 'licensed_357_stockholm')!
    const b = within(row).getByRole('button', { name: `Show the reasoning: ${label(inputOf(row).label)}` })
    expect(b.getAttribute('aria-expanded')).toBe('false')
    expect(b.querySelector('[data-chevron]')!.getAttribute('data-chevron')).toBe('down')
    await userEvent.click(b)
    expect(b.getAttribute('aria-expanded')).toBe('true')
    expect(b.getAttribute('aria-label')).toBe(`Hide the reasoning: ${label(inputOf(row).label)}`)
    expect(b.querySelector('[data-chevron]')!.getAttribute('data-chevron')).toBe('up')
    const text = row.querySelector<HTMLElement>('[data-reasoning="licensed_357_stockholm"]')!
    expect(text.id).toBe(b.getAttribute('aria-controls'))
    expect(text.textContent).toContain('483 is the police')
    // Only that row opened; the dialog stays open.
    expect(dialog.querySelectorAll('[data-reasoning]').length).toBe(1)
    expect(screen.getByRole('dialog')).toBe(dialog)
    await userEvent.click(b)
    await waitFor(() => expect(row.querySelector('[data-reasoning]')).toBeNull())
  })

  it('list nothing as going straight into the normalisation: it is worked out from the weights', async () => {
    tree()
    const dialog = await open('posterior:andersson_alone')
    expect(straightIn(dialog)).toEqual([])
    expect(headings(dialog).length).toBeGreaterThan(10)
    expect(headings(dialog)[0]).not.toBe('Into this box')
  })
})
