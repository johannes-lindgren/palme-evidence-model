// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState, type ReactNode } from 'react'
import { paramsOf, resolve, totalOf } from '@repo/calc'
import { I18nContext, makeI18n } from '../i18n'
import { handoverModel as model } from '../model/handover'
import { evaluate, modelResults, valuesOf } from '../model/bayes'
import { EditParams, ParamsEditContext } from './evidenceSwitch'
import FactsSection from './FactsSection'
import ParamsCard from './ParamsCard'
import PersonTree from './PersonTree'
import { SetValueContext } from './setValue'
import type { Values } from '../model/types'

/**
 * A box's pencil opens the box itself: the same card, with its formula, and under it the parameters that are the
 * box's own (those written in it), not those of the boxes that go into it. An edit there changes the value everywhere.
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
const open = async (key: string) => {
  await userEvent.click(within(cardOf(key)).getAllByRole('button', { name: PENCIL })[0])
  return screen.getByRole('dialog')
}
/** Closes the open dialog, and waits until it is gone (the page behind it can be used again). */
const close = async () => {
  await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Close' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
}
/** The fields under the opened card, top to bottom: the numbers that can be changed there. */
const fieldOrder = (dialog: HTMLElement) => {
  const list = dialog.querySelector<HTMLElement>('[data-params-list]')
  return list ? within(list).getAllByRole('textbox').map((x) => x.getAttribute('aria-label')!) : []
}
const fields = (dialog: HTMLElement) => fieldOrder(dialog).sort()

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
    expect(within(card).getByRole('button', { name: 'Show the inputs' })).toBeTruthy()
    expect(dialog.querySelectorAll('[data-calc-node]').length).toBe(1)
  })

  it('lists only the box’s own parameters, not those of the boxes that go into it', async () => {
    facts()
    const { own, all } = boxOf('illegal_357_per_man')
    // The box reads one parameter itself, and depends on more through the calculation it uses.
    expect(own).toEqual(['men_stockholm'])
    expect(all.length).toBeGreaterThan(own.length)
    expect(fields(await open('illegal_357_per_man'))).toEqual(fieldsFor(own))
  })

  it('does so for every box of the shared calculations', { timeout: 60_000 }, async () => {
    facts()
    const boxes = model.facts!.flatMap((s) => s.trees).map((t) => t.id)
    let withOwn = 0
    for (const id of boxes) {
      const pencil = within(cardOf(id)).queryAllByRole('button', { name: PENCIL })[0]
      if (!pencil) continue
      const { own } = boxOf(id)
      const dialog = await open(id)
      expect(dialog.querySelector(`[data-opened-card="${id}"]`), id).not.toBeNull()
      expect(fields(dialog), id).toEqual(fieldsFor(own))
      // With none of its own, it says so, and points to its inputs.
      expect(!!dialog.querySelector('[data-no-own-params]'), id).toBe(own.length === 0)
      if (own.length > 0) withOwn++
      await close()
    }
    expect(withOwn).toBeGreaterThan(3)
  })

  it('lists them in the order the box’s formula reads them', async () => {
    facts()
    const { own } = boxOf('plot')
    // Not the order of the model's list of parameters, which has the plots after all the attacks.
    expect(own).toEqual(['leader_attacks_plots', 'leader_attacks'])
    expect(model.inputs.findIndex((i) => i.id === own[0])).toBeGreaterThan(model.inputs.findIndex((i) => i.id === own[1]))
    expect(fieldOrder(await open('plot'))).toEqual(own.map((id) => label(model.inputs.find((i) => i.id === id)!.label)))
  })

  it('has no pencil of its own once opened; its inputs, shown, have theirs', async () => {
    facts()
    const dialog = await open('illegal_357_per_man')
    expect(within(dialog).queryByRole('button', { name: PENCIL })).toBeNull()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Show the inputs' }))
    const input = dialog.querySelector<HTMLElement>('[data-node="illegal_357_per_man/illegal_357s"]')!
    expect(input).not.toBeNull()
    // The input's pencil opens the input, with its own parameters.
    await userEvent.click(within(input).getByRole('button', { name: PENCIL }))
    const inner = document.querySelector<HTMLElement>('[data-opened-card="illegal_357_per_man/illegal_357s"]')!.closest<HTMLElement>('[role="dialog"]')!
    expect(fields(inner)).toEqual(fieldsFor(boxOf('illegal_357_per_man', 'illegal_357s').own))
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

  it('is not drawn for a box that depends on no parameter', () => {
    render(<App>{() => <EditParams ids={[]} title="No parameters" />}</App>)
    expect(screen.queryByRole('button', { name: PENCIL })).toBeNull()
  })
})

describe('the pencil of the Parameters card', () => {
  it('opens the card with all of its parameters: they are its own', async () => {
    // One of them a share counted as x of n: one row, its x and its n.
    const ids = ['people_within_reach', 'share_men', 'innocent_holdouts']
    expect(model.inputs.find((i) => i.id === 'innocent_holdouts')!.total).toBeDefined()
    render(<App>{() => <ParamsCard title="Parameters" description="What it depends on." ids={ids} scenario={<span>the scenario picker</span>} />}</App>)
    const dialog = await open('parameters')
    expect(dialog.querySelector('[data-opened-card="parameters"] [data-node="parameters"]')).not.toBeNull()
    expect(within(dialog).getByText('the scenario picker')).toBeTruthy()
    expect(fields(dialog)).toEqual(fieldsFor(ids))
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
  const total = () => fields(screen.getByRole('dialog')).length

  it('open their own box: only the Parameters card lists every parameter', { timeout: 60_000 }, async () => {
    tree()
    await userEvent.click(within(cardOf('parameters')).getByRole('button', { name: PENCIL }))
    const every = total()
    expect(every).toBeGreaterThan(20)
    await close()
    const keys = [...document.querySelectorAll<HTMLElement>('[data-node]')]
      .filter((c) => c.dataset.node !== 'parameters' && within(c).queryAllByRole('button', { name: PENCIL }).length > 0)
      .map((c) => c.dataset.node!)
    // Bayes' rule, his weight, all the evidence, everyone else, his starting probability.
    expect(keys.length).toBeGreaterThan(3)
    for (const key of keys) {
      const dialog = await open(key)
      const card = dialog.querySelector<HTMLElement>(`[data-opened-card="${key}"] [data-node="${key}"]`)!
      expect(card, key).not.toBeNull()
      // Each is worked out from the boxes that go into it: its formula, and no long list of everyone's parameters.
      expect(card.querySelector('.katex'), key).not.toBeNull()
      expect(fields(dialog).length, key).toBeLessThan(every)
      await close()
    }
  })
})
