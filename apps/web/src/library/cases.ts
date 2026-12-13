/**
 * The list of attacks on well-known people since 1900 (docs/research/assassinations/cases.csv),
 * shown in the library as the source "assassination-cases". Columns are described in the folder's index.md.
 */
import csv from '../../../../docs/research/assassinations/cases.csv?raw'

export interface AttackCase {
  target: string
  year: number
  country: string
  role: string
  /** 1 head of state or government, 2 other national figure, 3 celebrity. */
  tier: string
  /** W Western democracy, D other rich democracy, X other. */
  region: string
  setting: string
  guard: string
  weapon: string
  outcome: string
  /** L lone actor, S small circle, O organised. */
  cls: string
  /** H agreed, M a serious alternative exists, L open. */
  cert: string
  alt: string
  note: string
  /** The same in Swedish. */
  country_sv: string
  role_sv: string
  note_sv: string
}

const [head, ...rows] = csv.trim().split(/\r?\n/).map((l) => l.split('|'))

export const CASES: AttackCase[] = rows.map((r) => {
  const o = Object.fromEntries(head.map((k, i) => [k, r[i] ?? '']))
  return { ...o, year: Number(o.year) } as unknown as AttackCase
})

/** Attacks like Palme's: Western democracy, a political figure, on foot in public, little or no guard, a gun. */
export const likePalme = (c: AttackCase) =>
  c.region === 'W' && c.tier !== '3' && (c.setting === 'street' || c.setting === 'event') && c.guard !== 'heavy' && c.weapon === 'gun'

/** A plot: more than one person behind it (a small circle or an organised plot). */
export const isPlot = (c: AttackCase) => c.cls !== 'L'

/** Library id of the list, and the view of it that shows only the attacks like Palme's. */
export const CASES_ID = 'assassination-cases'
export const LIKE_PALME_VIEW = `${CASES_ID}#like-palme`
