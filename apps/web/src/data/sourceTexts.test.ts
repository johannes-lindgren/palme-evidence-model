import { describe, expect, it } from 'vitest'
import data from '../../../../docs/evidence.json'
import { EXTRA_PARAMS } from './texts'

/**
 * No text in the model or the app's wording may write a model value as a fixed number: a description must follow
 * an edit. Numbers go in as {input} placeholders, or are filled from the values where the text is built.
 * Small whole numbers (counts, 0/1 switches) are too common in plain words to check. Left out: the profiles, which
 * quote the sources (dates, heights as recorded), and texts.ts, whose descriptions the texts test checks; its sources quote.
 */
const values = [...data.global_parameters.map((p) => [p.value, (p as { total?: number }).total]), ...EXTRA_PARAMS.map((p) => [p.value, (p as { total?: number }).total])]
  .flat()
  .filter((x): x is number => typeof x === 'number' && Number.isFinite(x) && !(Number.isInteger(x) && x < 20))

const sources = import.meta.glob<string>(['../model/*.ts', '../i18n.ts', '!../model/*.test.ts', '!../model/profiles.ts'], { query: '?raw', import: 'default', eager: true })

/** The string literals of a source file, with the parts filled in from code (${…}) left out. */
const strings = (src: string) =>
  [...src.matchAll(/'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`/g)].map((m) => m[0].replace(/\$\{[^}]*\}/g, ' ').replace(/\\u00a0/g, ' '))

/** A value as written in English or Swedish, not part of a longer number; from 1000 up only with a separator (a year is not a count). */
const writtenAs = (x: number) =>
  [x.toLocaleString('en'), x.toLocaleString('sv').replace(/\s/g, ' '), ...(x < 1000 ? [String(x)] : [])].map(
    (s) => new RegExp(`(?<![\\d.,_a-zA-Z])${s.replace(/[.,]/g, '\\$&')}(?![\\d_a-zA-Z]|[.,]\\d${Number.isInteger(x) ? '|\\s?%' : ''})`),
  )

describe('source texts', () => {
  it('finds the sources', () => expect(Object.keys(sources).length).toBeGreaterThan(5))
  it('write no model value as a fixed number', () => {
    // Each value's patterns built once; only literals with a digit are checked.
    const patterns = values.map((x) => [x, writtenAs(x)] as const)
    const found = Object.entries(sources).flatMap(([file, src]) =>
      strings(src)
        .filter((s) => /\d/.test(s))
        .flatMap((s) => {
          const plain = s.replace(/\s/g, ' ')
          return patterns.filter(([, rs]) => rs.some((r) => r.test(plain))).map(([x]) => `${file}: ${x} in ${s.slice(0, 90)}`)
        }),
    )
    expect(found).toEqual([])
  })
})
