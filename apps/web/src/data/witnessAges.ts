import type { Vector } from '@repo/calc'
import { tx, type Text } from '../i18n'

/** A scene witness's estimate of the gunman's age, from the police records transcribed on wpu.nu. */
export interface WitnessAge {
  name: string
  /** What the witness said, as written in the record (Swedish). */
  said: string
  /** What the witness saw. */
  saw: Text
  /** A stated range, e.g. "30–40 år". */
  from?: number
  to?: number
  /** A single number ("about 40", "in his forties"): counted as that number with the usual error. */
  about?: number
  /** The police record. */
  record: string
  url: string
}

const WPU = 'https://wpu.nu/wiki/'

/**
 * Every scene witness found so far who gave the gunman's age as a number. Left out: Jan-Åke Svensson
 * ("sannolikt inte äldre", no number) and Nicola Fauzzi ("22", for a man walking behind the Palmes
 * before the shots, and it is unclear whose age it is). About 19 witnesses on wpu.nu's list are not checked yet.
 * How close each witness was is not recorded here yet, so all count as equally reliable.
 */
export const WITNESS_AGES: WitnessAge[] = [
  { name: 'Inge Morelius', said: '30–40 år', saw: tx('The shooting', 'Skotten'), from: 30, to: 40, record: 'E107-00', url: `${WPU}Inge_Morelius` },
  { name: 'Anders Delsborn', said: 'cirka 40 år', saw: tx('The shooting, from a taxi', 'Skotten, från en taxi'), about: 40, record: 'E17-00', url: `${WPU}Anders_Delsborn` },
  { name: 'Jan Andersson', said: 'cirka 40 år', saw: tx('The man running to the stairs', 'Mannen som sprang mot trapporna'), about: 40, record: 'E9978-01-A', url: `${WPU}Jan_Andersson` },
  { name: 'Leif Ljungqvist', said: 'cirka 40 år', saw: tx('The man fleeing into Tunnelgatan', 'Mannen som flydde in på Tunnelgatan'), about: 40, record: 'E9978-00-A', url: `${WPU}Leif_Ljungqvist` },
  {
    name: 'Anna Hage',
    said: 'medelålders 35-40-45 år',
    saw: tx('The man running into Tunnelgatan', 'Mannen som sprang in på Tunnelgatan'),
    from: 35,
    to: 45,
    record: 'E19-00-C',
    url: `${WPU}Anna_Hage`,
  },
  { name: 'Lisbeth Palme', said: '40-årsåldern', saw: tx('The man at the corner after the shots', 'Mannen vid hörnet efter skotten'), about: 40, record: 'T116-00', url: `${WPU}Lisbeth_Palme` },
  {
    name: 'Yvonne Nieminen',
    said: 'mellan 35-45 års ålder',
    saw: tx('A man running on David Bagares gata', 'En man som sprang på David Bagares gata'),
    from: 35,
    to: 45,
    record: 'E15-01',
    url: `${WPU}Yvonne_Nieminen`,
  },
]

/** What a witness said, as one number: "about 40" is 40, a range its middle. */
export const witnessCentre = (w: WitnessAge) => (w.about !== undefined ? w.about : (w.from! + w.to!) / 2)

const lang = (t: Text, l: 'en' | 'sv') => (typeof t === 'string' ? t : t[l])

/** A witness's name as part of a parameter's id: "Anders Delsborn" → anders_delsborn. */
export const witnessSlug = (name: string) =>
  name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z]+/g, '_')
    .replace(/^_|_$/g, '')

/** The parameter that holds what a witness said: one per witness, so each can be changed. */
export const witnessAgeId = (w: WitnessAge) => `witness_age_${witnessSlug(w.name)}`

/** What each witness said, as a parameter: named by the witness, its source what they said, what they saw and where. */
export const WITNESS_AGE_INPUTS = WITNESS_AGES.map((w) => ({
  id: witnessAgeId(w),
  label: tx(`Age, according to ${w.name}`, `Ålder enligt ${w.name}`),
  value: witnessCentre(w),
  unit: 'years',
  status: 'sourced' as const,
  source: tx(`”${w.said}” (${w.record}). Saw: ${lang(w.saw, 'en')}.`, `”${w.said}” (${w.record}). Såg: ${lang(w.saw, 'sv')}.`),
}))

/** What each witness said, one entry each, labelled by the witness and read from their parameter: a vector for the calculation trees. */
export const WITNESS_AGE_VECTOR: Vector<Text> = {
  id: 'witness_ages',
  title: tx('Witness ages', 'Vittnenas åldrar'),
  unit: 'years',
  symbol: 'w',
  description: tx('A range counts as its middle.', 'Ett spann räknas som dess mitt.'),
  entries: WITNESS_AGES.map((w) => ({ label: w.name, value: witnessCentre(w), input: witnessAgeId(w), source: w.url })),
}
