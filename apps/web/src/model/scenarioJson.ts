import type { Values } from './types'

/** A scenario as JSON, to save or share: its name, every parameter's value by id (null: no value yet), and the ids of what is switched off. */
export interface ScenarioJson {
  scenario: string
  values: Values
  switchedOff: string[]
}

export function scenarioJson(scenario: string, values: Values, off: Iterable<string>): string {
  const sorted = Object.fromEntries(Object.keys(values).sort().map((k) => [k, values[k]])) as Values
  const doc: ScenarioJson = { scenario, values: sorted, switchedOff: [...off].sort() }
  return JSON.stringify(doc, null, 2) + '\n'
}

/** A file name for it: the scenario's name in plain letters. */
export const scenarioFileName = (scenario: string) =>
  `palme-scenario-${scenario.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'scenario'}.json`
