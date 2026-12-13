/**
 * The counts the suspect tabs build on, as calculation trees: how many people could have done it,
 * and how likely a given male was to have an illegal .357. Shown above the tabs; the suspect tabs show them inline.
 */
import type { CalcTree, Chain, Line, Step } from '../calc'
import { ITEM_ARGUMENT } from '../data/texts'
import { tx, type Text } from '../i18n'
import type { EvidenceItem, Values } from './types'

export interface FactSection {
  title: Text
  trees: CalcTree<Text>[]
  /** Grid columns on wide screens, one per tree. */
  columns?: string
}

/**
 * No one counted the illegal .357s: illegal handguns in Sweden ("a few tens of thousands" of illegal guns,
 * read as 30,000, times the share that were handguns) per licensed handgun, applied to Stockholm's licensed .357s. These are the
 * steps of the tree below; the count is a named step, used by the model.
 */
const illegalSteps: Step<Text>[] = [
  {
    op: 'start',
    title: tx('Illegal guns in Sweden', 'Illegala vapen i Sverige'),
    line: tx(
      'No one counted illegal .357s. SOU 1989:44 puts illegal guns in Sweden in 1986 at “a few tens of thousands”.',
      'Ingen räknade illegala .357:or. SOU 1989:44 uppskattar de illegala vapnen i Sverige 1986 till ”några tiotusental”.',
    ),
    value: { input: 'illegal_guns_sweden' },
    unit: 'guns',
  },
  {
    op: 'times',
    title: tx('Illegal handguns in Sweden', 'Illegala handeldvapen i Sverige'),
    line: tx('Times the share that were handguns. Rifles are left out.', 'Gånger andelen som var handeldvapen. Gevär räknas bort.'),
    by: { input: 'illegal_handgun_share' },
    unit: 'handguns',
  },
  {
    op: 'divide',
    title: tx('Illegal handguns per licensed handgun', 'Illegala handeldvapen per licensierat'),
    line: tx('Divided by the licensed handguns in Sweden.', 'Delat med de licensierade handeldvapnen i Sverige.'),
    by: { input: 'licensed_handguns_sweden' },
    unit: 'ratio',
  },
  {
    op: 'times',
    title: tx('Applied to licensed .357s in Stockholm', 'Tillämpat på licensierade .357:or i Stockholm'),
    line: tx(
      'Times the licensed .357s in Stockholm, assuming a .357 is as common among illegal handguns as among licensed ones.',
      'Gånger de licensierade .357:orna i Stockholm, om en .357 är lika vanlig bland illegala handeldvapen som bland licensierade.',
    ),
    by: { input: 'licensed_357_stockholm' },
    unit: '357s',
    id: 'illegal_357s',
  },
]
const people: CalcTree<Text> = {
  id: 'people',
  title: tx('People who could have planned it within a couple of hours', 'Personer som kan ha planerat det inom ett par timmar'),
  description: tx(
    'A killer who saw Palme by chance that evening, for example at the Grand cinema, and planned the murder in the couple of hours before Palme walked home. Anyone within walking distance with no alibi could have done that. Where they lived does not matter: someone from Gothenburg who was in Stockholm that evening and has no alibi is in the pool.',
    'En gärningsman som såg Palme av en slump den kvällen, till exempel på biografen Grand, och planerade mordet under de par timmar innan Palme gick hem. Alla inom gångavstånd utan alibi kunde ha gjort det. Var de bodde spelar ingen roll: någon från Göteborg som var i Stockholm den kvällen och saknar alibi ingår i urvalet.',
  ),
  steps: [
    {
      op: 'start',
      title: tx('Within reach', 'Inom räckhåll'),
      line: tx('People within walking distance of the scene that evening.', 'Personer inom gångavstånd från mordplatsen den kvällen.'),
      value: { input: 'people_within_reach' },
      unit: 'people',
    },
    { op: 'times', title: tx('Male', 'Manlig'), line: tx('Witnesses described a man.', 'Vittnena beskrev en man.'), by: { input: 'share_men' } },
    {
      op: 'times',
      title: tx('No alibi', 'Inget alibi'),
      line: tx('Men with no alibi at 23:21 on a Friday, estimated by the share living alone.', 'Män utan alibi kl. 23.21 en fredag, uppskattat med andelen ensamboende.'),
      by: { input: 'share_living_alone' },
    },
  ],
}

/**
 * Engström's pool. He could only have met Palme by chance on the street, so the pool is the men who were
 * out near the scene and alone, not everyone within reach who could have waited outside the cinema.
 */
export const street: CalcTree<Text> = {
  id: 'street',
  title: tx('People who could have shot him on first sight', 'Personer som kan ha skjutit honom när de först såg honom'),
  description: tx(
    'A killer who shot Palme the moment he first saw him, on the street, with no time to plan, as Engström would have. He had to be out near the scene, and alone, at the time.',
    'En gärningsman som sköt Palme i samma stund som han först såg honom, på gatan, utan tid att planera, som Engström skulle ha gjort. Han måste ha varit ute nära mordplatsen, och ensam, vid tidpunkten.',
  ),
  steps: [
    {
      op: 'start',
      title: tx('Out near the scene', 'Ute nära mordplatsen'),
      line: tx(
        'People within a few minutes’ walk at 23:21 who were not at home: outdoors, in bars and restaurants, leaving cinemas, at work.',
        'Personer inom några minuters gångavstånd kl. 23.21 som inte var hemma: utomhus, på barer och restauranger, på väg från biografer, på jobbet.',
      ),
      value: { input: 'people_out_near_scene' },
      unit: 'people',
    },
    {
      op: 'times',
      title: tx('Male', 'Manlig'),
      line: tx('Witnesses described a man.', 'Vittnena beskrev en man.'),
      by: { input: 'share_men' },
    },
    {
      op: 'times',
      title: tx('Alone', 'Ensam'),
      line: tx(
        'Alone, or able to slip away from company for a few minutes (to the toilet, for a smoke) without being missed.',
        'Ensam, eller kunde smita från sällskapet några minuter (till toaletten, för att röka) utan att saknas.',
      ),
      by: { input: 'share_alone' },
    },
  ],
}

/**
 * The probability that a given male in Stockholm had an illegal .357. The only gun count the result uses:
 * the untested licensed gun and the tested ones are handled in the evidence itself.
 */
export const illegal357: CalcTree<Text> = {
  id: 'illegal_357_per_man',
  title: tx('Probability a given male in Stockholm had an illegal .357', 'Sannolikhet att en given man i Stockholm hade en illegal .357'),
  description: tx(
    'The bullets came from a .357 Magnum. No one counted the illegal ones, so they are estimated from illegal handguns per licensed handgun, then spread over the men in Stockholm.',
    'Kulorna kom från en .357 Magnum. Ingen räknade de illegala, så de uppskattas från illegala handeldvapen per licensierat, och fördelas sedan på männen i Stockholm.',
  ),
  steps: [
    ...illegalSteps,
    {
      op: 'divide',
      title: tx('Per male in Stockholm', 'Per man i Stockholm'),
      line: tx('Divided by the men in Stockholm.', 'Delat med männen i Stockholm.'),
      by: { input: 'men_stockholm' },
      unit: 'probability',
    },
  ],
}

export const FACTS: FactSection[] = [
  { title: tx('People who could have been the killer', 'Personer som kan ha varit gärningsmannen'), trees: [people, street] },
  { title: tx('Guns', 'Vapen'), trees: [illegal357] },
]

/**
 * A suspect's starting probability: the count he belongs to (from above), then that he is the one
 * among them, with why he is in the count: 1 in that many. "Acted alone" follows only while P(plot) > 0.
 */
export function startChain(hypId: string, v: Values, items: EvidenceItem[]): Chain<Text> | undefined {
  const who: Record<string, { name: string; suspect: string; count: 'people' | 'street'; items: string[] }> = {
    andersson_alone: { name: 'Andersson', suspect: 'andersson', count: 'people', items: ['a_lived_nearby', 'no_alibi'] },
    pettersson_alone: { name: 'Pettersson', suspect: 'pettersson', count: 'people', items: ['p_presence', 'no_alibi'] },
    engstrom_alone: { name: 'Engström', suspect: 'engstrom', count: 'street', items: ['e_presence'] },
  }
  const w = who[hypId]
  if (!w) return undefined
  const lines: Line<Text>[] = w.items
    .map((id) => items.find((i) => i.id === id))
    .filter((i) => !!i)
    .map((i) => ({ label: i.short, text: ITEM_ARGUMENT[i.id]?.[w.suspect] ?? i.description, link: i.id }))
  const from = FACTS.flatMap((s) => s.trees).find((t) => t.id === w.count)!
  return {
    steps: [
      { op: 'start', title: from.title, line: tx('Counted above.', 'Räknat ovan.'), value: { ref: w.count }, unit: 'people' },
      { op: 'reciprocal', title: tx('The suspect is the one among them', 'Den misstänkte är den ende bland dem'), lines, unit: 'probability' },
      ...(v.p_plot > 0
        ? [
            {
              op: 'times' as const,
              title: tx('Acted alone', 'Agerade ensam'),
              line: tx('The killer acted alone, not as part of a plot.', 'Gärningsmannen agerade ensam, inte som del av en konspiration.'),
              by: { input: 'p_plot', oneMinus: true },
            },
          ]
        : []),
    ],
  }
}
