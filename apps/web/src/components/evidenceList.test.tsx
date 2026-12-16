// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { I18nContext, makeI18n, UI } from '../i18n'
import { evidenceFor } from '../model/about'
import { evaluate, valuesOf } from '../model/bayes'
import { handoverModel as model } from '../model/handover'
import { flattenTree, isCounted, PRIOR_STEPS } from '../model/types'
import EvidenceList from './EvidenceList'

/**
 * The two tabs under a suspect's tree, "Counted" and "Not counted yet", against the model: every piece the tree
 * counts is in the first, and no piece is in the wrong one. The tabs are filled from the model's calculations, so
 * these hold for whatever the model counts.
 */

afterEach(cleanup)

const values = valuesOf(model)
const all = new Set(model.counted)
const full = evaluate(model, values, all)
const noop = () => {}
const ui = UI.en
const en = makeI18n('en', noop)
const title = (id: string) => en.t(model.items.find((i) => i.id === id)!.title)

const show = (s: string) =>
  render(
    <I18nContext value={en}>
      <EvidenceList model={model} full={full} items={evidenceFor(model, `${s}_alone`)} hyps={[`${s}_alone`]} values={values} onChange={noop} enabled={all} onToggle={noop} />
    </I18nContext>,
  )
/** The titles of the cards in the open tab. */
const cards = () => [...document.querySelectorAll('[data-evidence]')].map((e) => e.getAttribute('data-evidence')!)

describe.each(['andersson', 'engstrom', 'pettersson'])('%s’s evidence tabs', (s) => {
  const mine = evidenceFor(model, `${s}_alone`)
  const counted = mine.filter(isCounted).map((i) => i.id)
  const listed = mine.filter((i) => !isCounted(i)).map((i) => i.id)

  it('"Counted" holds every piece his tree counts, and what is counted inside other numbers', () => {
    show(s)
    expect(screen.getByRole('tab', { name: `${ui.counted} (${counted.length})` }).getAttribute('aria-selected')).toBe('true')
    expect(cards().sort()).toEqual([...counted].sort())
    const tree = flattenTree(model.treeFor!(`${s}_alone`)).filter((id) => id !== PRIOR_STEPS)
    expect(tree.filter((id) => !cards().includes(id))).toEqual([])
    // None of them says it is not counted.
    expect(screen.queryByText(ui.notCountedNote)).toBeNull()
  })

  it('"Not counted yet" holds the rest, each saying so, none with a number to change', async () => {
    show(s)
    await userEvent.click(screen.getByRole('tab', { name: `${ui.notCounted} (${listed.length})` }))
    expect(cards().sort()).toEqual([...listed].sort())
    expect(screen.getAllByText(ui.notCountedNote)).toHaveLength(listed.length)
    expect(screen.queryByText(ui.numbersYouCanChange)).toBeNull()
    expect(screen.queryAllByRole('textbox')).toEqual([])
    // No piece the tree counts is here.
    for (const id of model.counted) expect(cards()).not.toContain(id)
  })
})

describe('the evidence tabs, today', () => {
  it('Andersson: the witness description, the gun and his behaviour are counted; the gait and the range are not', async () => {
    show('andersson')
    for (const id of ['age', 'height', 'clothing', 'weapon_type', 'a_untested_gun', 'a_ammo', 'a_board_absence', 'a_suicide', 'no_alibi', 'a_lived_nearby']) expect(cards()).toContain(id)
    await userEvent.click(screen.getByRole('tab', { name: new RegExp(`^${ui.notCounted}`) }))
    expect(screen.getByText(title('a_description'))).toBeTruthy()
    expect(screen.getByText(title('a_range_quit'))).toBeTruthy()
  })

  it('Engström: Andersson’s counted evidence counts against him too, and having no gun is counted in the weapon type', () => {
    show('engstrom')
    for (const id of ['a_untested_gun', 'a_ammo', 'a_board_absence', 'a_suicide', 'e_presence', 'e_gun']) expect(cards()).toContain(id)
    expect(screen.getByText(ui.countedIn(title('weapon_type')))).toBeTruthy()
  })
})
