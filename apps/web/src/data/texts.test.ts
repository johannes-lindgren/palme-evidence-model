import { describe, expect, it } from 'vitest'
import data from '../../../../docs/evidence.json'
import type { Text } from '../i18n'
import { EXTRA_PARAMS, ITEM_ARGUMENT, ITEM_SUMMARY, ITEM_SV } from './texts'

/** Every value the model takes as input. Small whole numbers (counts, 0/1 switches) are too common in plain words to check. */
const values = [...data.global_parameters.map((p) => p.value), ...EXTRA_PARAMS.map((p) => p.value)].filter(
  (x): x is number => typeof x === 'number' && Number.isFinite(x) && !(Number.isInteger(x) && x < 20),
)

const both = (t: Text | undefined) => (t === undefined ? [] : typeof t === 'string' ? [t] : [t.en, t.sv])

/** The texts that explain the evidence. Sources may quote what a source says; these must not repeat a model value. */
const texts = [
  ...Object.values(ITEM_SUMMARY).flatMap(both),
  ...Object.values(ITEM_ARGUMENT).flatMap((bySuspect) => Object.values(bySuspect).flatMap(both)),
  ...Object.values(ITEM_SV).flatMap((i) => [i.description, i.formula, i.comment]),
  ...data.evidence.flatMap((i) => [i.description, i.formula, i.comment]),
]

/**
 * A value written as a number in English or Swedish, not as part of a longer number. From 1000 up only with a separator, so a year is not taken for a count.
 * A count (a whole number) followed by % is a percentage in a quote, not the count.
 */
const writtenAs = (x: number) =>
  [x.toLocaleString('en'), x.toLocaleString('sv').replace(/\s/g, ' '), ...(x < 1000 ? [String(x)] : [])].map(
    (s) => new RegExp(`(?<![\\d.,])${s.replace(/[.,]/g, '\\$&')}(?![\\d]|[.,]\\d${Number.isInteger(x) ? '|\\s?%' : ''})`),
  )

describe('texts', () => {
  it('repeat no model value as a fixed number (the calculation shows the numbers)', () => {
    // "per 100,000" is a rate's unit, not a value.
    const plain = (s: string) => s.replace(/\s/g, ' ').replace(/per 100[ ,]000/g, 'per hundred thousand')
    const found = texts.flatMap((s) => values.filter((x) => writtenAs(x).some((r) => r.test(plain(s)))).map((x) => `${x} in: ${s}`))
    expect(found).toEqual([])
  })
})
