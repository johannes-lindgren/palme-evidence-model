// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { err, ok, type Result } from '@repo/calc'
import { I18nContext, makeI18n } from '../i18n'
import { evaluate, valuesOf } from '../model/bayes'
import { handoverModel as model } from '../model/handover'
import { personNumbers } from '../model/numbers.test-helpers'
import { makeFormat } from '@repo/format'
import ReasonableDoubt, { DoubtScale, type Person } from './ReasonableDoubt'

/** The headline chart and its table draw whatever the probabilities are: none, 0, 1, and all but 0 and 1. */

// The width of the screen, for the wide drawing and the phone's (jsdom has no layout, so no media queries).
const screenOf = (width: number) => {
  window.matchMedia = ((q: string) => {
    const max = /max-width:\s*([\d.]+)px/.exec(q)
    return { matches: !!max && width <= Number(max[1]), media: q, addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {} }
  }) as unknown as typeof window.matchMedia
}
afterEach(cleanup)

const person = (name: string, p: Result, doubt: Result = p.ok ? ok(1 - p.value) : p): Person => ({ id: name.toLowerCase(), name, p, doubt })
const draw = (people: Person[]) =>
  render(
    <I18nContext value={makeI18n('en', () => {})}>
      <DoubtScale people={people} />
    </I18nContext>,
  )
/** The names written in the chart, and everything in the table's row or column heads. */
const inChart = () => [...document.querySelectorAll('svg text')].map((t) => t.textContent)
const clean = () => expect(document.body.innerHTML).not.toMatch(/NaN|Infinity|undefined/)

describe.each([['wide', 1400], ['phone', 390]] as const)('the headline chart (%s)', (_, width) => {
  it.each([
    ['certain', person('Certain', ok(1))],
    ['impossible', person('Impossible', ok(0))],
    ['an error', person('Broken', err({ kind: 'divideByZero' }))],
  ] as const)('%s: no place on the scale, so in the table only; the others stay', (_, odd) => {
    screenOf(width)
    draw([person('Likely', ok(0.99)), odd, person('Unlikely', ok(1e-7))])
    expect(inChart()).toContain('Likely')
    expect(inChart()).toContain('Unlikely')
    expect(inChart()).not.toContain(odd.name)
    expect(screen.getAllByText(odd.name).length).toBe(1)
    clean()
  })

  it('draws the bars alone when no one has a place on it', () => {
    screenOf(width)
    draw([person('A', ok(0)), person('B', ok(1)), person('C', err({ kind: 'outOfRange', input: 'x', value: -1 }))])
    expect(document.querySelectorAll('svg line').length).toBeGreaterThan(5)
    clean()
  })

  it('draws a chance as small, and a doubt as small, as a number can be', () => {
    screenOf(width)
    draw([person('Tiny', ok(1e-300)), person('Sure', ok(1), ok(1e-300))])
    expect(inChart()).toContain('Tiny')
    expect(inChart()).toContain('Sure')
    clean()
  })
})

describe('the conviction table', () => {
  it('most likely first, those with no value last, with the reason and no verdict', () => {
    screenOf(1400)
    draw([person('Broken', err({ kind: 'divideByZero' })), person('Impossible', ok(0)), person('Certain', ok(1))])
    const rows = [...document.querySelectorAll('tbody tr')].map((r) => (r as HTMLElement).textContent!)
    expect(rows.map((r) => r.match(/^[A-Z][a-z]+/)![0])).toEqual(['Certain', 'Impossible', 'Broken'])
    expect(rows[0]).not.toMatch(/[✗≈–]/)
    expect(rows[1]).not.toMatch(/[✓≈–]/)
    expect(rows[2]).toContain('Division by 0')
    expect(rows[2]).not.toMatch(/[✓✗≈]/)
  })
})

describe('the switches', () => {
  it('both follow what is switched off: a piece of evidence, or all of a suspect’s', () => {
    screenOf(1400)
    const result = evaluate(model, valuesOf(model))
    const f = makeFormat('en')
    const seen = new Set<string>()
    for (const off of [[], ['a_suicide'], ['evidence:andersson_alone']]) {
      render(
        <I18nContext value={makeI18n('en', () => {})}>
          <ReasonableDoubt model={model} result={result} off={new Set(off)} />
        </I18nContext>,
      )
      const want = f.chance(personNumbers(model, result, 'andersson_alone', new Set(off)).p)
      seen.add(want)
      const texts = inChart()
      expect(texts[texts.indexOf('Andersson') + 1], `${off}`).toBe(want)
      expect([...document.querySelectorAll('tbody th')].map((x) => x.textContent!.replace(/\s+/g, ' ')), `${off}`).toContain(`Andersson ${want}`)
      cleanup()
    }
    expect(seen.size).toBe(3)
  })
})
