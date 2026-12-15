import { describe, expect, it } from 'vitest'
import { scenarioFileName, scenarioJson } from './scenarioJson'
import type { Values } from './types'

describe('scenario as JSON', () => {
  it('holds the name, every value by id (sorted) and what is switched off', () => {
    const doc = JSON.parse(scenarioJson('Custom 1', { b: 2, a: 0.5 } as Values, new Set(['height', 'age'])))
    expect(doc).toEqual({ scenario: 'Custom 1', values: { a: 0.5, b: 2 }, switchedOff: ['age', 'height'] })
    expect(Object.keys(doc.values)).toEqual(['a', 'b'])
  })
  it('writes a parameter without a value as null', () => {
    expect(JSON.parse(scenarioJson('Custom 1', { a: NaN } as Values, [])).values).toEqual({ a: null })
  })
  it('names the file after the scenario, in plain letters', () => {
    expect(scenarioFileName('Eget 1')).toBe('palme-scenario-eget-1.json')
    expect(scenarioFileName('Försiktig')).toBe('palme-scenario-forsiktig.json')
  })
})
