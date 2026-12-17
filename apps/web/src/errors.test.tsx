// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { cleanup, fireEvent, render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { createTheme } from '@mui/material'
import { ERROR_KINDS } from '@repo/calc'
import { ExpandAllContext } from '@repo/calc-view'
import { I18nContext, makeI18n, UI, type Lang } from './i18n'
import { handoverModel as model } from './model/handover'
import { evaluate, rangesOf, valuesOf } from './model/bayes'
import { personResult } from './model/personGraph'
import type { Values } from './model/types'
import PersonTree from './components/PersonTree'
import { EvidenceCard } from './components/EvidenceList'

/** A bad parameter in the suspects' trees and the evidence's numbers: what is written, where, in both languages. */

// Each draws a whole tree with every box open, which takes a while on a slow machine.
vi.setConfig({ testTimeout: 30_000 })

afterEach(() => {
  cleanup()
  document.body.innerHTML = ''
})

const noop = () => {}
const SUSPECTS = ['andersson_alone', 'engstrom_alone', 'pettersson_alone']
const v = valuesOf(model)
const ranges = rangesOf(model)
const counted = new Set(model.items.filter((i) => i.counted).map((i) => i.id))

const inApp = (node: ReactNode, lang: Lang = 'en') => (
  <I18nContext value={makeI18n(lang, noop)}>
    <ExpandAllContext value={true}>{node}</ExpandAllContext>
  </I18nContext>
)
const tree = (values: Values, hypId: string, lang?: Lang, off: string[] = []) => {
  const result = evaluate(model, values, new Set([...counted].filter((i) => !off.includes(i))))
  const full = evaluate(model, values)
  // Only read, not clicked: as markup, without its styles: much faster than mounting a whole tree with every box open.
  document.body.innerHTML = renderToStaticMarkup(inApp(<PersonTree model={model} result={result} full={full} off={new Set(off)} hypId={hypId} values={values} onChange={noop} />, lang)).replace(/<style[^>]*>.*?<\/style>/gs, '')
  return personResult(model, full, hypId, new Set(off))
}
const badges = () => [...document.querySelectorAll<HTMLElement>('[data-error]')]
const answer = () => document.querySelector('[data-node="result"]')!.textContent!
/** The reasons, as opposed to "No result" in what depends on them. */
const reasons = (lang: Lang) => ERROR_KINDS.filter((k) => k !== 'missing').map((k) => UI[lang].errors[k])

describe('the words for an error', () => {
  it.each(['en', 'sv'] as const)('%s: a reason for every kind, each its own; a missing value is a dash everywhere', (lang) => {
    const { errors, passedOn } = UI[lang]
    expect(Object.keys(errors).sort()).toEqual([...ERROR_KINDS].sort())
    expect(Object.keys(passedOn).sort()).toEqual([...ERROR_KINDS].sort())
    expect(new Set(Object.values(errors)).size).toBe(ERROR_KINDS.length)
    expect([errors.missing, passedOn.missing]).toEqual(['–', '–'])
    // One word for an error passed on, and it is none of the reasons.
    expect(new Set(ERROR_KINDS.filter((k) => k !== 'missing').map((k) => passedOn[k])).size).toBe(1)
    expect(reasons(lang)).not.toContain(passedOn.outOfRange)
  })
  it('the two languages share none but the dash', () => {
    const all = (lang: Lang) => [...reasons(lang), UI[lang].passedOn.outOfRange]
    expect(all('en').filter((w) => all('sv').includes(w))).toEqual([])
  })
})

describe('a suspect’s tree', () => {
  it.each(SUSPECTS)('%s: nothing is an error at today’s values, though a height is not known', (h) => {
    expect(tree(v, h).p.ok).toBe(true)
    expect(badges()).toEqual([])
    expect(document.body.textContent).not.toContain(UI.en.passedOn.outOfRange)
  })

  it.each(['en', 'sv'] as const)('%s: the reason at one box of his own tree, his age; "No result" on the way down and in the answer', (lang) => {
    tree({ ...v, engstrom_age: -5 }, 'engstrom_alone', lang)
    const texts = badges().map((b) => b.textContent)
    // His weight is drawn twice, on top of his fraction and again in all cases together: the same boxes, so the
    // same box gives the reason in both, and no other box does.
    const reasons = badges().filter((b) => b.textContent === UI[lang].errors.outOfRange)
    expect(reasons).toHaveLength(2)
    expect(new Set(reasons.map((b) => b.closest('[data-calc-def]')?.getAttribute('data-calc-def')))).toEqual(new Set(['likelihood:age:engstrom_alone']))
    expect(texts.filter((t) => t !== UI[lang].errors.outOfRange).every((t) => t === UI[lang].passedOn.outOfRange)).toBe(true)
    expect(texts.length).toBeGreaterThan(4)
    expect(answer()).toContain(UI[lang].passedOn.outOfRange)
    expect(answer()).not.toContain(UI[lang].errors.outOfRange)
  })

  it('the answer is red when it is an error: how likely it was him, and how likely it was not', () => {
    const main = createTheme().palette.error.main
    const RED = `rgb(${[1, 3, 5].map((n) => parseInt(main.slice(n, n + 2), 16)).join(', ')})`
    const isRed = (e: Element) => getComputedStyle(e).color === RED
    /** The words in the answer that turn red. Mounted, so that its styles are there. */
    const red = (values: Values) => {
      cleanup()
      const r = evaluate(model, values, counted)
      render(<I18nContext value={makeI18n('en', noop)}><PersonTree model={model} result={r} full={r} off={new Set()} hypId="engstrom_alone" values={values} onChange={noop} /></I18nContext>)
      return [...document.querySelectorAll('[data-node="result"] span')].filter((e) => isRed(e) && !isRed(e.parentElement!)).map((e) => e.textContent)
    }
    expect(red({ ...v, engstrom_age: -5 })).toEqual(['No result', 'No result'])
    expect(red(v)).toEqual([])
  })

  it('with the evidence that has the error switched off, his answer is a number again', () => {
    const values = { ...v, engstrom_age: -5 }
    expect(tree(values, 'engstrom_alone', 'en', ['age']).p.ok).toBe(true)
    expect(answer()).not.toContain(UI.en.passedOn.outOfRange)
  })

  // One parameter from each part of the calculation, just below what it can be (ranges.test.ts tries every parameter's value).
  const outside = ['share_men', 'share_living_alone', 'men_stockholm', 'coat_prob', 'height_sd_cm', 'age_witness_mean_error', 'innocent_holdouts', 'mp_share', 'leader_attacks', 'suicide_if_innocent'].map((id): [string, number] => [id, ranges[id].min! - 1])
  it.each(outside)('%s = %d: every box after an error says "No result", every other error says why', (id, x) => {
    const { p } = tree({ ...v, [id]: x }, 'andersson_alone')
    expect(answer().includes(UI.en.passedOn.outOfRange)).toBe(!p.ok)
    expect(document.body.textContent).not.toMatch(/NaN|Infinity|undefined/)
    const wrong = badges().flatMap((b) => {
      // Its box, with the boxes above it, stands before the badge on its arrow. The last one, into the answer, has none.
      const above = b.parentElement!.firstElementChild!
      if (!above.querySelector('[data-calc-node]')) return []
      const came = above.querySelectorAll('[data-error]').length > 0
      const says = b.textContent === UI.en.passedOn.outOfRange
      return came === says ? [] : [`${b.textContent} under "${above.textContent!.slice(-60)}"`]
    })
    expect(wrong).toEqual([])
  })
})

describe('the evidence’s numbers', () => {
  const numbers = (values: Values) => {
    cleanup()
    const item = model.items.find((i) => i.id === 'age')!
    render(inApp(<EvidenceCard item={item} props={{ model, full: evaluate(model, values), hyps: SUSPECTS, values, onChange: noop, enabled: counted}} />))
    fireEvent.click([...document.querySelectorAll('button')].at(-1)!)
    // His own numbers, not the witnesses' table in the same card.
    const table = [...document.querySelectorAll('table')].find((t) => t.textContent!.includes(UI.en.factorHead))!
    return [...table.querySelectorAll('tbody tr')].map((r) => [...r.querySelectorAll('td')].map((c) => c.textContent))
  }
  it('"No result" in the row it is in, numbers in the others', () => {
    const rows = numbers({ ...v, engstrom_age: -5 })
    expect(rows.map((r) => r.includes('No result'))).toEqual([false, true, false])
    expect(numbers(v).flat()).not.toContain('No result')
  })
})