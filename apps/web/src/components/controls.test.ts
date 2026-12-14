import { describe, expect, it } from 'vitest'

// Every box gets its controls (pencil, on/off switch, boxes/formula switch) from the shared box, which places them:
// no view builds or places its own. Only the evidence controls component itself uses the buttons.
const sources = import.meta.glob<string>(['./*.tsx', '!./*.test.tsx', '!./evidenceSwitch.tsx', '!./EditButton.tsx'], { query: '?raw', import: 'default', eager: true })

describe('no view hand-builds a box’s controls', () => {
  it('finds the views', () => expect(Object.keys(sources).length).toBeGreaterThan(10))
  it.each(Object.entries(sources))('%s uses the shared controls only', (_, src) => {
    expect(src).not.toMatch(/\bOnOffToggle\b|\bEditButton\b|\bDisplayToggle\b|node-actions|node-switches/)
  })
})
