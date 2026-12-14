import type { Vector } from '@repo/calc'
import { tx, type Text } from '../i18n'

/** A scene witness's estimate of the gunman's height, from the police records transcribed on wpu.nu. */
export interface WitnessHeight {
  name: string
  /** What the witness said, as written in the record (Swedish). */
  said: string
  /** A stated range, e.g. "180–185 cm". */
  from?: number
  to?: number
  /** A single number ("about 180"): counted as that number with the usual error. */
  about?: number
  /** The police record. */
  record: string
  url: string
}

const WPU = 'https://wpu.nu/wiki/'

/**
 * Every scene witness found so far who gave the gunman's height as a number. Left out: Inge Morelius
 * ("Längre än Olof och Lisbeth Palme", E107-00), which gives no number.
 * How close each witness was is not recorded here yet, so all count as equally reliable.
 */
export const WITNESS_HEIGHTS: WitnessHeight[] = [
  { name: 'Anders Delsborn', said: '180-185 cm lång', from: 180, to: 185, record: 'E17-00-A, 14 March 1986', url: `${WPU}Anders_Delsborn` },
  // On 1 March (E9978-01) he said "över 180 cm"; the later statement gives a range.
  { name: 'Jan Andersson', said: '180-190cm', from: 180, to: 190, record: 'E9978-01-B, 8 April 1986', url: `${WPU}Jan_Andersson` },
  { name: 'Leif Ljungqvist', said: 'Cirka 180 cm lång', about: 180, record: 'E9978-00-A, 1 March 1986', url: `${WPU}Leif_Ljungqvist` },
  { name: 'Anna Hage', said: 'Medellängd, 170-180 cm', from: 170, to: 180, record: 'E19-00-C, 2 April 1986', url: `${WPU}Anna_Hage` },
  { name: 'Lisbeth Palme', said: 'Cirka 180 cm lång', about: 180, record: 'T116-00, 1 March 1986', url: `${WPU}Lisbeth_Palme` },
  // The wpu.nu page does not tie this statement to a specific record.
  { name: 'Yvonne Nieminen', said: 'ca 175-178 cm lång', from: 175, to: 178, record: 'E15', url: `${WPU}Yvonne_Nieminen` },
]

/** What a witness said, as one number: "about 180" is 180, a range its middle. */
export const heightCentre = (w: WitnessHeight) => (w.about !== undefined ? w.about : (w.from! + w.to!) / 2)

/** What each witness said, as one number each, with the police record it comes from: a vector for the calculation trees. */
export const WITNESS_HEIGHT_VECTOR: Vector<Text> = {
  id: 'witness_heights',
  title: tx('What each witness said', 'Vad varje vittne sa'),
  unit: 'cm',
  symbol: 'w',
  entries: WITNESS_HEIGHTS.map((w) => ({ label: `${w.name} (”${w.said}”)`, value: heightCentre(w), source: w.url })),
}
