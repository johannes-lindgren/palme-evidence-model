import { describe, expect, it } from 'vitest'
import { CASES, isPlot, likePalme } from './cases'
import { EXTRA_PARAMS } from '../data/texts'
import { handoverModel as m } from '../model/handover'
import { citedBy, entry, INPUT_REFS, ITEM_REFS, SOURCES, TREE_REFS, WRITEUPS } from '.'
import { inline, parse } from './markdown'

describe('library', () => {
  it('ids are unique', () => {
    const ids = [...WRITEUPS, ...SOURCES].map((e) => e.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('every link points at a real entry, and from a real input, piece of evidence or tree', () => {
    const trees = (m.facts ?? []).flatMap((s) => s.trees.map((t) => t.id))
    for (const [k, ids] of Object.entries(INPUT_REFS)) {
      expect(m.inputs.map((i) => i.id)).toContain(k)
      for (const id of ids) expect(entry(id), id).toBeDefined()
    }
    for (const [k, ids] of Object.entries(ITEM_REFS)) {
      expect(m.items.map((i) => i.id)).toContain(k)
      for (const id of ids) expect(entry(id), id).toBeDefined()
    }
    for (const [k, ids] of Object.entries(TREE_REFS)) {
      expect(trees).toContain(k)
      for (const id of ids) expect(entry(id), id).toBeDefined()
    }
  })

  it('write-ups have a body in both languages and cite real sources', () => {
    for (const w of WRITEUPS) {
      const body = w.body as { en: string; sv: string }
      expect(body.en.length).toBeGreaterThan(100)
      expect(body.sv.length).toBeGreaterThan(100)
      for (const s of w.sources) expect(entry(s)?.kind, s).not.toBe('writeup')
    }
  })

  it('knows what cites a source', () => {
    const c = citedBy('sou-1989-44')
    expect(c.writeups).toContain('illegal-guns')
    expect(c.inputs).toContain('illegal_guns_sweden')
    expect(c.trees).toContain('illegal_357_per_man')
  })
})

describe('markdown', () => {
  it('parses headings, paragraphs, lists and tables', () => {
    const b = parse('## Title\n\nOne\nline.\n\n- a\n- **b**\n\n1. x\n2. y\n\n| A | B |\n|---|---|\n| 1 | [l](https://x.se) |\n')
    expect(b.map((x) => x.t)).toEqual(['h', 'p', 'ul', 'ol', 'table'])
    expect(b[1]).toEqual({ t: 'p', text: [{ t: 'text', s: 'One line.' }] })
    expect(b[4]).toEqual({
      t: 'table',
      head: [[{ t: 'text', s: 'A' }], [{ t: 'text', s: 'B' }]],
      rows: [[[{ t: 'text', s: '1' }], [{ t: 'a', s: 'l', href: 'https://x.se' }]]],
    })
  })

  it('inline bold, italic and links', () => {
    expect(inline('a **b** *c* [d](u)')).toEqual([
      { t: 'text', s: 'a ' },
      { t: 'b', s: 'b' },
      { t: 'text', s: ' ' },
      { t: 'i', s: 'c' },
      { t: 'text', s: ' ' },
      { t: 'a', s: 'd', href: 'u' },
    ])
  })

  it('the illegal-guns write-up parses into its sections with tables', () => {
    const b = parse((WRITEUPS[0].body as { en: string }).en)
    expect(b.filter((x) => x.t === 'h').length).toBeGreaterThanOrEqual(6)
    expect(b.filter((x) => x.t === 'table').length).toBe(2)
  })
})

describe('the list of attacks', () => {
  it('has 123 attacks, and the attacks like Palme\'s give the plot inputs', () => {
    const like = CASES.filter(likePalme)
    const input = (id: string) => EXTRA_PARAMS.find((p) => p.id === id)!.value
    expect(CASES).toHaveLength(123)
    expect(like).toHaveLength(input('leader_attacks'))
    expect(like.filter(isPlot)).toHaveLength(input('leader_attacks_plots'))
  })

  it('has country, role and note in Swedish for every attack', () => {
    for (const c of CASES) expect([c.country_sv, c.role_sv, c.note_sv].every(Boolean), c.target).toBe(true)
  })
})
