import { describe, expect, it } from 'vitest'
import { fillText, makeFormat, placeholders } from '@repo/format'
import { sharedResults } from '../components/sharedCalcs'
import { valuesOf } from './bayes'
import { handoverModel as m } from './handover'

/** Every source file whose texts the app shows: the model and the app's wording. */
const sources = import.meta.glob<string>(['./*.ts', '../i18n.ts', '../data/texts.ts', '!./*.test.ts'], { query: '?raw', import: 'default', eager: true })

/** The placeholders written in the string literals of a source file ({{id}} or {{id:format}}). */
const written = Object.entries(sources).flatMap(([file, src]) =>
  [...src.matchAll(/'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`/g)]
    // What code fills in (${…}) is not a placeholder.
    .map((lit) => lit[0].replace(/\$\{[^}]*\}/g, ' '))
    .flatMap((text) => placeholders(text).map((p) => ({ file, ...p, text }))),
)

const values = m.derive ? m.derive(valuesOf(m)) : valuesOf(m)
const nodes = sharedResults(m, values)
// The same lookup as the app's calculation context: an input, else a shared calculation's result.
const lookup = (id: string) => values[id] ?? nodes[id]?.value

describe('placeholders in the texts', () => {
  it('are used (the holdout line names its count)', () => {
    expect(written.some((p) => p.id === 'innocent_holdouts_total')).toBe(true)
  })
  it('all resolve against the model, in both languages', () => {
    const bad = written.flatMap((p) =>
      ['en', 'sv'].flatMap((lang) => {
        try {
          fillText(p.text, lookup, makeFormat(lang as 'en' | 'sv'))
          return []
        } catch (e) {
          return [`${p.file}: ${(e as Error).message.slice(0, 120)}`]
        }
      }),
    )
    expect(bad).toEqual([])
  })
  it('fill the holdout line from the values and follow an edit', () => {
    const line = 'None of the {{innocent_holdouts_total}} other owners held out.'
    expect(fillText(line, lookup, makeFormat('en'))).toBe(`None of the ${makeFormat('en').count(values.innocent_holdouts_total)} other owners held out.`)
    const edited: Record<string, number> = { ...values, innocent_holdouts_total: 600 }
    expect(fillText(line, (id) => edited[id], makeFormat('en'))).toBe('None of the 600 other owners held out.')
  })
})
