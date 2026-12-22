import type { CalcTree, Chain, Operand, Step } from '@repo/calc'
import { tx, type Text } from '../i18n'
import { ageCalc } from './age'
import { ammoCalc } from './ammo'
import { borrowed357, handgunPerMan, plotGunCalc, plotHandgun, unlicensed357 } from './counts'
import { heightCalc } from './height'
import { holdoutStep } from './holdout'
import type { ItemCalc } from './types'

/**
 * Each counted piece of evidence as a calculation per case: how likely the evidence is if that case is what
 * happened (P(E | H)). Built once, from no values: every number is a parameter, a constant or another calculation,
 * so the model's result follows any edit and the whole of it can be saved and loaded as data.
 */

type Suspect = 'andersson' | 'engstrom' | 'pettersson'
const SUSPECT_OF: Record<string, Suspect> = { andersson_alone: 'andersson', engstrom_alone: 'engstrom', pettersson_alone: 'pettersson' }
const isAndersson = (h: string) => SUSPECT_OF[h] === 'andersson'

/** A likelihood that is a fixed number, with what it means. */
const fixed = (title: Text, value: number, unit = 'ratio'): ItemCalc => ({ parts: [], chain: { steps: [{ op: 'start', title, value, unit }] } })
const GIVEN_MALE = tx('A given male: the average, 1', 'En given man: genomsnittet, 1')
const input = (id: string, oneMinus?: boolean): Operand => ({ input: id, ...(oneMinus && { oneMinus }) })
const from = (title: Text, value: Operand, unit = 'probability'): Step<Text> => ({ op: 'start', title, value, unit })
const chain = (...steps: Step<Text>[]): Chain<Text> => ({ steps })

/**
 * Clothing. c = chance the killer wore the coat, judged from the witnesses alone (as if coats and jackets were equally
 * common), so k = c / (1 − c) is how many times likelier the witnesses' accounts are if he wore a coat. q = share of men
 * out that night wearing each (normalised to sum to 1). w = probability the suspect wore a coat that night, if he did
 * it. Compared with a given male: (w·k + (1 − w)) / (q_coat·k + q_jacket). While we don't know what he wore, w = q_coat, so 1.
 */
const CLOTHING_PARTS: CalcTree<Text>[] = [
  {
    id: 'coat_k',
    title: tx('Coat vs jacket', 'Rock mot jacka'),
    description: tx('Likelihood ratio.', 'Rimlighetskvot.'),
    steps: [from(tx('Chance he wore the coat, from the witnesses', 'Sannolikhet att han bar rocken, enligt vittnena'), input('coat_prob')), { op: 'divide', title: tx('Over the chance he did not', 'Delat med sannolikheten att han inte gjorde det'), by: input('coat_prob', true), unit: 'ratio' }],
  },
  {
    id: 'coat_q_total',
    title: tx('Probability a man wore a coat or a jacket', 'Sannolikhet att en man bar rock eller jacka'),
    // The two shares need not add up to 1: each is taken as a part of both together.
    steps: [{ op: 'sum', title: tx('Probability a man wore a coat or a jacket', 'Sannolikhet att en man bar rock eller jacka'), unit: 'ratio', branches: [chain(from(tx('Men in coats', 'Män i rock'), input('q_coat'))), chain(from(tx('Men in jackets', 'Män i jacka'), input('q_jacket')))] }],
  },
  {
    id: 'coat_any_male',
    title: tx('Likelihood if it was another man', 'Rimlighet om det var en annan man'),
    steps: [
      {
        op: 'sum',
        title: tx('Likelihood if it was another man', 'Rimlighet om det var en annan man'),
        branches: [
          chain(from(tx('Men in coats', 'Män i rock'), input('q_coat')), { op: 'divide', title: tx('Of all', 'Av alla'), by: { ref: 'coat_q_total' } }, { op: 'times', title: tx('Weighed by how much likelier', 'Vägt med hur mycket troligare'), by: { ref: 'coat_k' }, unit: 'ratio' }),
          chain(from(tx('Men in jackets', 'Män i jacka'), input('q_jacket')), { op: 'divide', title: tx('Of all', 'Av alla'), by: { ref: 'coat_q_total' } }),
        ],
      },
    ],
  },
]
const clothing = (wore: string): ItemCalc => ({
  parts: CLOTHING_PARTS,
  chain: chain({
    op: 'sum',
    title: tx('What he wore, compared with a given male', 'Vad han bar, jämfört med en given man'),
    unit: 'ratio',
    branches: [
      chain(from(tx('Coat: his chance of a coat', 'Rock: hans sannolikhet för rock'), input(wore)), { op: 'times', title: tx('Weighed by how much likelier', 'Vägt med hur mycket troligare'), by: { ref: 'coat_k' }, unit: 'ratio' }, { op: 'divide', title: tx('Against a given male', 'Mot en given man'), by: { ref: 'coat_any_male' }, unit: 'ratio' }),
      chain(from(tx('Jacket: his chance of a jacket', 'Jacka: hans sannolikhet för jacka'), input(wore, true)), { op: 'divide', title: tx('Against a given male', 'Mot en given man'), by: { ref: 'coat_any_male' }, unit: 'ratio' }),
    ],
  }),
})

/** A suspect with no gun of his own: that he had none is evidence of its own in the list, counted here, in the weapon type. */
const NO_GUN_OF_HIS_OWN: Record<string, string> = { engstrom_alone: 'e_gun', pettersson_alone: 'p_gun' }

/** Board absence: if the reports are right, guilty he stays away as expected; not guilty, his only break starts at that very meeting. */
const BOARD_ONE_MEETING: CalcTree<Text> = {
  id: 'board_one_meeting',
  title: tx('Probability his one break starts at that meeting', 'Sannolikhet att hans enda uppehåll börjar vid just det mötet'),
  steps: [
    from(tx('Board meetings a year', 'Styrelsemöten per år'), input('board_meetings_per_year'), ''),
    { op: 'times', title: tx('Times his years on the board', 'Gånger hans år i styrelsen'), by: input('board_years') },
    { op: 'reciprocal', title: tx('One of all his board meetings', 'Ett av alla hans styrelsemöten'), unit: 'probability' },
    { op: 'ifUnknown', title: tx('No meetings: says nothing', 'Inga möten: säger ingenting'), inputs: [], value: 1 },
  ],
}
const board = (ifTrue: Operand, title: Text): ItemCalc => ({
  parts: [BOARD_ONE_MEETING],
  chain: chain({
    op: 'sum',
    title: tx('Chance of the reported absence', 'Sannolikhet för den rapporterade frånvaron'),
    unit: 'probability',
    branches: [
      chain(from(tx('The reports are right', 'Uppgifterna stämmer'), input('board_claim_true')), { op: 'times', title, by: ifTrue }),
      chain(from(tx('The reports are wrong: says nothing', 'Uppgifterna stämmer inte: säger ingenting'), input('board_claim_true', true))),
    ],
  }),
})

/**
 * The sold gun never found. Andersson says he sold his .357 in 1992. If he is innocent, it went to a buyer: either
 * out of circulation (abroad, dumped, kept in a drawer), or among criminals' guns, where some are seized each year.
 * A seized gun is traced to its registered owner by its serial number, so a gun still among them would most likely
 * have been found by now: it is missed every year with 1 − the yearly seizure rate.
 */
const GUN_SEIZURE_RATE: CalcTree<Text> = {
  id: 'gun_seizure_rate',
  title: tx('Probability a criminal’s gun is seized in a year', 'Sannolikhet att en kriminells vapen tas i beslag under ett år'),
  steps: [
    from(tx('Guns seized by the police a year', 'Vapen som polisen tar i beslag per år'), input('guns_seized_per_year'), 'guns'),
    { op: 'times', title: tx('Share linked to a shooting', 'Andel kopplade till en skjutning'), by: input('seized_share_shooting'), unit: 'guns' },
    { op: 'divide', title: tx('Of the illegal guns in Sweden now', 'Av de illegala vapnen i Sverige nu'), by: input('criminal_guns_sweden_now'), unit: 'probability' },
  ],
}
const SOLD_GUN_UNFOUND: CalcTree<Text> = {
  id: 'sold_gun_unfound',
  title: tx('Probability a gun sold by an innocent owner is never found', 'Sannolikhet att ett vapen som en oskyldig ägare sålt aldrig hittas'),
  steps: [
    {
      op: 'sum',
      title: tx('Probability a gun sold by an innocent owner is never found', 'Sannolikhet att ett vapen som en oskyldig ägare sålt aldrig hittas'),
      unit: 'probability',
      branches: [
        chain(from(tx('It left circulation: abroad, dumped or kept in a drawer', 'Det lämnade omlopp: utomlands, dumpat eller kvar i en låda'), input('gun_leaves_circulation'))),
        chain(
          from(tx('Probability it is not seized in a year', 'Sannolikhet att det inte tas i beslag under ett år'), { ref: GUN_SEIZURE_RATE.id, oneMinus: true }),
          { op: 'power', title: tx('Every year since he sold it', 'Varje år sedan han sålde det'), by: input('gun_years_unfound'), unit: 'probability' },
          { op: 'times', title: tx('It stayed among criminals’ guns', 'Det blev kvar bland kriminellas vapen'), by: input('gun_leaves_circulation', true), unit: 'probability' },
        ),
      ],
    },
  ],
}

const SUICIDE_INPUTS = ['suicide_if_guilty', 'suicide_if_innocent', 'suicide_at_door_if_guilty', 'suicide_at_door_if_innocent']
const suicide = (year: string, door: string, title: Text): ItemCalc => ({
  parts: [],
  chain: chain(
    from(tx('Suicide that year', 'Självmord det året'), input(year)),
    { op: 'times', title: tx('While police are at the door', 'Medan polisen står vid dörren'), by: input(door) },
    // Until all four probabilities are set, the item counts as ×1.
    { op: 'ifUnknown', title, inputs: SUICIDE_INPUTS, value: 1 },
  ),
})

/** Of the men with a handgun, the share who had a .357 this way: the killer had a gun, so he was one of them. */
const amongGunMen: Step<Text> = {
  op: 'divide',
  title: tx('Among men with a handgun', 'Bland män med ett handeldvapen'),
  line: tx('The killer had a gun, so of the men who had one, this share had a .357 this way.', 'Gärningsmannen hade ett vapen, så av männen som hade ett hade den här andelen en .357 på det här sättet.'),
  by: { ref: handgunPerMan.id },
  unit: 'probability',
}
/** That it was a .357, then times a handgun at close range, as for a plot. */
const closeRange = (...steps: Step<Text>[]): ItemCalc => ({
  parts: [],
  chain: chain(...steps, { op: 'times', title: plotHandgun.title, by: { ref: plotHandgun.id }, unit: 'probability' }),
})

/** Each counted item's likelihood for one case (by hypothesis id). */
export const LIKELIHOODS: Record<string, (h: string) => ItemCalc> = {
  // No alibi at 23:21: if Andersson or Pettersson shot him, he had none, and neither did (Andersson's was false).
  // Anyone else, the plots included, as a given male: the share of men with no alibi on a Friday night, estimated
  // by the share living alone.
  no_alibi: (h) =>
    h === 'andersson_alone' || h === 'pettersson_alone'
      ? fixed(tx('He had no alibi', 'Han hade inget alibi'), 1, 'probability')
      : { parts: [], chain: chain(from(tx('A given male with no alibi at 23:21: the share living alone', 'En given man utan alibi kl. 23.21: andelen ensamboende'), input('share_living_alone'))) },

  // Age is counted here only, not in the pool: each witness's range as a curve, multiplied together (age.ts).
  age: (h) => (SUSPECT_OF[h] ? ageCalc(SUSPECT_OF[h]) : fixed(GIVEN_MALE, 1)),

  // Height, like age; not known yet: counted as a given male.
  height: (h) => {
    const s = SUSPECT_OF[h]
    if (!s) return fixed(GIVEN_MALE, 1)
    const c = heightCalc(s)
    return { ...c, chain: { ...c.chain, steps: [...c.chain.steps, { op: 'ifUnknown', title: tx('Height not known: counted as a given male', 'Längden okänd: räknas som en given man'), inputs: [`${s}_height_cm`], value: 1 }] } }
  },

  clothing: (h) => (SUSPECT_OF[h] ? clothing(`${SUSPECT_OF[h]}_wore_coat`) : fixed(tx('Unknown man: baseline', 'Okänd man: utgångsläge'), 1)),

  // Every case: a handgun at close range (as often for a lone killer as for a plot), and that it was a .357. A lone
  // killer is picked among the men with a gun (in his start), so for a man with no gun known it is the share of the men
  // with a handgun who had a .357 his way.
  weapon_type: (h) => {
    if (isAndersson(h)) return closeRange(from(tx('Owns a Smith & Wesson .357', 'Äger en Smith & Wesson .357'), 1))
    if (h === 'other_local_owner') return closeRange(from(tx('Owns a licensed .357', 'Äger en licensierad .357'), 1))
    if (h === 'illegal_357_holder') return closeRange(from(tx('Has an illegal .357', 'Har en illegal .357'), 1))
    // No licence: his own illegal .357 or a borrowed one. That he had no gun of his own is counted here.
    if (h === 'engstrom_alone' || h === 'pettersson_alone')
      return closeRange({ ...from(unlicensed357.title, { ref: unlicensed357.id }), countedHere: [NO_GUN_OF_HIS_OWN[h]] }, amongGunMen)
    // Owners and illegal holders are their own cases: anyone else could only have borrowed one.
    if (h === 'someone_else_lone') return closeRange(from(borrowed357.title, { ref: borrowed357.id }), amongGunMen)
    // A plot can use any weapon: a handgun at close range, and then a .357.
    return plotGunCalc()
  },

  // How often an innocent owner holds out (q), measured on the other owners of the same list.
  a_untested_gun: (h) => {
    if (isAndersson(h)) return fixed(tx('If guilty, his gun avoids the test', 'Om skyldig undgår hans vapen provet'), 1, 'probability')
    if (h !== 'other_local_owner') return { parts: [], chain: chain(holdoutStep()) }
    // Another owner did it: Andersson still held out innocently, and the killer's own gun got past the test.
    const past: CalcTree<Text> = {
      id: 'gun_got_past',
      title: tx('Probability their gun got past the test', 'Sannolikhet att deras vapen tog sig förbi provet'),
      steps: [
        {
          op: 'sum',
          title: tx('Probability their gun got past the test', 'Sannolikhet att deras vapen tog sig förbi provet'),
          unit: 'probability',
          branches: [
            chain(from(tx('Among the other owners who held out', 'Bland de andra ägarna som höll sig undan'), input('innocent_holdouts'), ''), { op: 'divide', title: tx('Of all the other owners', 'Av alla de andra ägarna'), by: input('innocent_holdouts_total'), unit: 'probability' }, { op: 'ifUnknown', title: tx('No other owners: none', 'Inga andra ägare: ingen'), inputs: [], value: 0 }),
            chain(from(tx('The killer hands in the gun he used', 'Gärningsmannen lämnar in vapnet han använde'), input('killer_hands_in_gun')), { op: 'times', title: tx('Tested but wrongly cleared', 'Provskjutet men felaktigt avskrivet'), by: input('test_clearance_error') }),
          ],
        },
      ],
    }
    return { parts: [past], chain: chain(holdoutStep(), { op: 'times', title: past.title, by: { ref: past.id } }) }
  },

  // His sold gun was never found: if guilty, he kept it hidden or got rid of it; if not, it went to a buyer (above).
  a_gun_unfound: (h) =>
    isAndersson(h)
      ? { parts: [], chain: chain(from(tx('If guilty: his gun stays hidden', 'Om skyldig: hans vapen förblir gömt'), input('unfound_if_guilty'))) }
      : { parts: [GUN_SEIZURE_RATE, SOLD_GUN_UNFOUND], chain: chain(from(SOLD_GUN_UNFOUND.title, { ref: SOLD_GUN_UNFOUND.id })) },

  a_board_absence: (h) =>
    isAndersson(h)
      ? board(input('board_absence_if_guilty'), tx('If guilty: stays away from the board after the murder', 'Om skyldig: håller sig borta från styrelsen efter mordet'))
      : board({ ref: BOARD_ONE_MEETING.id }, tx('If not guilty: his one break happens to start at that meeting, one of all his board meetings', 'Om inte skyldig: hans enda uppehåll råkar börja vid just det mötet, ett av alla hans styrelsemöten')),

  // Of those with a .357, who had Metal Piercing: Andersson a × m ÷ s, anyone else the share s (as the reference), so 1.
  a_ammo: (h) => (isAndersson(h) ? ammoCalc() : fixed(tx('No known access: like any .357 owner, 1', 'Ingen känd tillgång: som vilken .357-ägare som helst, 1'), 1)),

  // Suicide that year × doing it while police are at the door.
  a_suicide: (h) =>
    isAndersson(h)
      ? suicide('suicide_if_guilty', 'suicide_at_door_if_guilty', tx('If guilty: kills himself while police are at the door', 'Om skyldig: tar sitt liv medan polisen står vid dörren'))
      : suicide('suicide_if_innocent', 'suicide_at_door_if_innocent', tx('If not guilty: kills himself while police are at the door', 'Om inte skyldig: tar sitt liv medan polisen står vid dörren')),
}

/** Every likelihood that is the same for all cases of one suspect is built once per suspect: the scope of its parts. */
export const scopeOf = (h: string) => SUSPECT_OF[h] ?? h

