import type { Folds } from '@repo/calc-view'
/**
 * The counts the suspect tabs build on, as calculation trees: how many people could have done it,
 * and how likely a given male was to have an illegal .357. Shown above the tabs; the suspect tabs show them inline.
 */
import { type CalcTree, type Chain, type Line, type Step } from '@repo/calc'
import { HYPOTHESIS_NAME, ITEM_ARGUMENT } from '../data/texts'
import { tx, type Text } from '../i18n'
import type { EvidenceItem, ItemCalc } from './types'

export interface FactSection {
  title: Text
  trees: CalcTree<Text>[]
  /** Grid columns on wide screens, one per tree. */
  columns?: string
  /** This section's exceptions to which boxes start folded (reused calculations do, other boxes don't). */
  folds?: Folds
}

/**
 * No one counted the illegal .357s: illegal handguns in Sweden ("a few tens of thousands" of illegal guns,
 * times the share that were handguns) per licensed handgun, applied to Stockholm's licensed .357s. These are the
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
    'A killer who saw Palme by chance that evening, for example at the Grand cinema, and planned the murder in the couple of hours before Palme walked home. Any man within walking distance could have done that. Where they lived does not matter: someone from Gothenburg who was in Stockholm that evening is in the pool. Whether he had an alibi is counted as evidence of its own.',
    'En gärningsman som såg Palme av en slump den kvällen, till exempel på biografen Grand, och planerade mordet under de par timmar innan Palme gick hem. Vilken man som helst inom gångavstånd kunde ha gjort det. Var de bodde spelar ingen roll: någon från Göteborg som var i Stockholm den kvällen ingår i urvalet. Om han hade alibi räknas som ett eget bevis.',
  ),
  // Symbols for when it is shown as a formula.
  symbol: 'N',
  symbols: { people_within_reach: 'R', share_men: 'p_{\\text{m}}' },
  steps: [
    {
      op: 'start',
      title: tx('Within reach', 'Inom räckhåll'),
      line: tx('People within walking distance of the scene that evening.', 'Personer inom gångavstånd från mordplatsen den kvällen.'),
      value: { input: 'people_within_reach' },
      unit: 'people',
    },
    // The count is the evidence "Pool of possible lone gunmen": this is where the model counts it.
    { op: 'times', title: tx('Male', 'Manlig'), line: tx('Witnesses described a man.', 'Vittnena beskrev en man.'), by: { input: 'share_men' }, countedHere: ['pool'] },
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
  // Symbols for when it is shown as a formula.
  symbol: 'N_{\\text{street}}',
  symbols: { people_out_near_scene: 'R_{\\text{scene}}', share_men: 'p_{\\text{m}}', share_alone: 'p_{\\text{alone}}' },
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
  // Symbols for when it is shown as a formula.
  symbol: 'p_{357}',
  symbols: { illegal_guns_sweden: 'G', illegal_handgun_share: 'h', licensed_handguns_sweden: 'L', licensed_357_stockholm: 'K', men_stockholm: 'M' },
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

/**
 * The other way to a .357 without a licence: getting one for the night, from a friend or a relative. Men who owned
 * one illegally (bought on the street, stolen, given) are counted by the tree above; this is the rest, scaled from it by
 * how offenders who used a gun say they got it: borrowed, against owned without a licence.
 */
export const borrowed357: CalcTree<Text> = {
  id: 'borrowed_357_per_man',
  title: tx('Probability a given male borrowed a .357', 'Sannolikhet att en given man lånade en .357'),
  description: tx(
    'A man with no .357 of his own could still borrow one, from a friend or a relative, legal or not. No one counted that, so it is scaled from the illegal .357s by how prison inmates who had a gun during their crime said they got it: borrowed or rented, against owned without buying it in a shop (off the street, stolen, bought from or given by someone they knew). A US survey, not Sweden at the time.',
    'En man utan egen .357 kunde ändå låna en, av en vän eller en släkting, laglig eller inte. Ingen räknade det, så det skalas från de illegala .357:orna efter hur fångar som hade ett vapen vid sitt brott sa att de fick tag i det: lånat eller hyrt, mot ägt utan att ha köpts i butik (på gatan, stulet, köpt av eller fått av någon de kände). En amerikansk undersökning, inte Sverige vid den tiden.',
  ),
  symbol: 'p_{\\text{borrow}}',
  symbols: { crime_guns_borrowed: 'b', crime_guns_owned_unlicensed: 'o' },
  steps: [
    { op: 'start', title: illegal357.title, value: { ref: illegal357.id }, unit: 'probability' },
    {
      op: 'times',
      title: tx('Times guns borrowed', 'Gånger lånade vapen'),
      line: tx('Offenders’ guns that were borrowed or rented from family or friends.', 'Brottslingars vapen som var lånade eller hyrda av familj eller vänner.'),
      by: { input: 'crime_guns_borrowed' },
    },
    {
      op: 'divide',
      title: tx('Per gun owned without a licence', 'Per vapen ägt utan licens'),
      line: tx('Divided by their guns owned without buying them in a shop.', 'Delat med deras vapen som ägdes utan att ha köpts i butik.'),
      by: { input: 'crime_guns_owned_unlicensed' },
      unit: 'probability',
    },
  ],
}

/** A man with no licence for a .357 could still have one: his own illegal one, or a borrowed one. */
export const unlicensed357: CalcTree<Text> = {
  id: 'unlicensed_357_per_man',
  title: tx('Probability a given male had a .357 without a licence, by any route', 'Sannolikhet att en given man hade en .357 utan licens, på något sätt'),
  description: tx(
    'His own illegal one, or a borrowed one. Used for a suspect with no licence. Someone else with an illegal .357 is a case of his own, so “someone else, alone” gets only the borrowed part.',
    'En egen illegal, eller en lånad. Används för en misstänkt utan licens. Någon annan med en illegal .357 är ett eget fall, så ”någon annan, ensam” får bara den lånade delen.',
  ),
  steps: [
    {
      op: 'sum',
      title: tx('Illegal or borrowed', 'Illegal eller lånad'),
      unit: 'probability',
      branches: [
        { steps: [{ op: 'start', title: illegal357.title, value: { ref: illegal357.id }, unit: 'probability' }] },
        { steps: [{ op: 'start', title: borrowed357.title, value: { ref: borrowed357.id }, unit: 'probability' }] },
      ],
    },
  ],
}

/**
 * The probability it was a plot: how often attacks like Palme's were planned by more than one person.
 * The 123 cases in docs/research/assassinations/cases.csv, narrowed to those like Palme's (write-up "plot-base-rate").
 * Every tab uses it: the lone killers are × (1 − it), the unknown assassin starts from it.
 */
export const plot: CalcTree<Text> = {
  id: 'plot',
  title: tx('Probability it was a plot', 'Sannolikhet att det var en konspiration'),
  description: tx(
    'How often attacks like Palme’s were planned by more than one person, rather than by one person alone: attacks since 1900 on well-known people in Western democracies, on foot in a public place, with little or no guard, with a gun. Counted from a list of attacks on well-known people worldwide; see the write-up for the list, the other subsets and the disputed cases.',
    'Hur ofta attacker som den mot Palme planerades av fler än en person, snarare än av en person ensam: attacker sedan 1900 mot välkända personer i västerländska demokratier, till fots på allmän plats, med lite eller inget skydd, med skjutvapen. Räknat ur en lista över attacker mot välkända personer i hela världen; se utredningen för listan, de andra urvalen och de omstridda fallen.',
  ),
  // A ratio of two counts: a formula reads faster than two boxes.
  symbol: 'P_{\\text{plot}}',
  symbols: { leader_attacks_plots: 'n_{\\text{plot}}', leader_attacks: 'n' },
  steps: [
    {
      op: 'start',
      title: tx('Plots', 'Konspirationer'),
      line: tx(
        'Attacks with more than one person behind them: an organised group, a state, a hired killer, or helpers who knew.',
        'Attacker med fler än en person bakom: en organiserad grupp, en stat, en inhyrd mördare eller medhjälpare som visste.',
      ),
      value: { input: 'leader_attacks_plots' },
      unit: 'attacks',
    },
    {
      op: 'divide',
      title: tx('Out of all the attacks like Palme’s', 'Av alla attacker som den mot Palme'),
      line: tx(
        'Western democracy, on foot in a public place, little or no guard, a gun, since 1900. Palme left out.',
        'Västerländsk demokrati, till fots på allmän plats, lite eller inget skydd, skjutvapen, sedan 1900. Palme utelämnad.',
      ),
      by: { input: 'leader_attacks' },
      unit: 'probability',
      // The share is the evidence "How often attacks like Palme's were plots": this is where the model counts it.
      countedHere: ['plot_base_rate'],
    },
  ],
}

/**
 * How often attacks like Palme's were with a handgun at close range, rather than a rifle from a distance or a shotgun.
 * Counted within the same 26 gun attacks as P(plot), which already holds "a gun", so a plot is not charged for the gun twice.
 */
export const plotHandgun: CalcTree<Text> = {
  id: 'plot_handgun',
  title: tx('Probability a plot attacks with a handgun at close range', 'Sannolikhet att en konspiration attackerar med ett handeldvapen på nära håll'),
  description: tx(
    'Of the gun attacks like Palme’s (the same list as the plot share), how many were with a handgun at close range rather than a rifle or a shotgun.',
    'Av vapenattackerna som liknar den mot Palme (samma lista som konspirationsandelen), hur många som skedde med ett handeldvapen på nära håll snarare än ett gevär eller hagelgevär.',
  ),
  // A plain ratio: one line of formula reads easier than two boxes.
  symbol: 'P_{\\text{hg}}',
  symbols: { leader_attacks_handgun: 'n_{\\text{hg}}', leader_attacks: 'n' },
  steps: [
    { op: 'start', title: tx('Attacks with a handgun at close range', 'Attacker med handeldvapen på nära håll'), value: { input: 'leader_attacks_handgun' }, unit: 'attacks' },
    {
      op: 'divide',
      title: tx('Out of all the attacks like Palme’s', 'Av alla attacker som den mot Palme'),
      line: tx(
        'All of them, not only the plots, which are too few to count on their own. These are already gun attacks, so the share is high.',
        'Alla, inte bara konspirationerna, som är för få för att räknas för sig. Det är redan vapenattacker, så andelen är hög.',
      ),
      by: { input: 'leader_attacks' },
      unit: 'probability',
    },
  ],
}

/** Stockholm's licensed handguns: Sweden's, in proportion to Stockholm's share of Sweden. */
export const stockholmHandguns: CalcTree<Text> = {
  id: 'stockholm_handguns',
  title: tx('Licensed handguns in Stockholm', 'Licensierade handeldvapen i Stockholm'),
  description: tx('Sweden’s licensed handguns, in proportion to Stockholm’s share of Sweden.', 'Sveriges licensierade handeldvapen, i proportion till Stockholms andel av Sverige.'),
  // Plain arithmetic with no evidence in it: easier to read as one formula than as four boxes.
  symbol: 'H',
  symbols: { men_stockholm: 'M', share_men: 'p_{\\text{m}}', sweden_population: 'S', licensed_handguns_sweden: 'L' },
  steps: [
    { op: 'start', title: tx('Men in Stockholm', 'Män i Stockholm'), value: { input: 'men_stockholm' }, unit: 'people' },
    { op: 'divide', title: tx('Everyone in Stockholm', 'Alla i Stockholm'), line: tx('Divided by the share of men.', 'Delat med andelen män.'), by: { input: 'share_men' } },
    { op: 'divide', title: tx('Stockholm’s share of Sweden', 'Stockholms andel av Sverige'), by: { input: 'sweden_population' }, unit: 'probability' },
    { op: 'times', title: tx('Licensed handguns in Sweden', 'Licensierade handeldvapen i Sverige'), by: { input: 'licensed_handguns_sweden' }, unit: 'handguns' },
  ],
}

/**
 * The probability a plot used Andersson's gun (he shot, or someone he gave it to): a handgun at close range,
 * a registered one from Stockholm, and his among them. The other registered guns were test-fired; that is
 * counted in the evidence, not here.
 */
export const plotAnderssonGun: CalcTree<Text> = {
  id: 'plot_andersson_gun',
  title: tx('Probability a plot used Andersson’s gun', 'Sannolikhet att en konspiration använde Anderssons vapen'),
  description: tx('He shot, or someone he gave it to.', 'Han sköt, eller någon han gav det till.'),
  // Built from two other trees: as a formula, each is a symbol that links to where it is calculated.
  symbol: 'P_{\\text{A}}',
  symbols: { plot_uses_registered_gun: 'r' },
  steps: [
    { op: 'start', title: plotHandgun.title, value: { ref: plotHandgun.id }, unit: 'probability' },
    {
      op: 'times',
      title: tx('A registered handgun from Stockholm', 'Ett registrerat handeldvapen från Stockholm'),
      line: tx('Rather than an illegal one, or one from elsewhere.', 'Snarare än ett illegalt, eller ett från någon annanstans.'),
      by: { input: 'plot_uses_registered_gun' },
    },
    { op: 'divide', title: tx('Andersson’s, among them', 'Anderssons, bland dem'), by: { ref: stockholmHandguns.id } },
  ],
}

/**
 * How likely a plot was to use a .357 revolver: a handgun at close range, and a .357 among Stockholm's
 * licensed handguns. Drawn inside the gun node of the unknown assassin's tree; the model's number is the same product.
 */
export function plotGunCalc(): ItemCalc {
  return {
    parts: [],
    chain: {
      steps: [
        { op: 'start', title: stockholmHandguns.title, value: { ref: stockholmHandguns.id }, unit: 'handguns' },
        { op: 'reciprocal', title: tx('One handgun among them', 'Ett handeldvapen bland dem'), unit: 'probability' },
        { op: 'times', title: tx('That were .357s', 'Som var .357:or'), by: { input: 'licensed_357_stockholm' } },
        { op: 'times', title: plotHandgun.title, by: { ref: plotHandgun.id } },
      ],
    },
  }
}

/**
 * The gun evidence in plain counts: the illegal .357s whose holder is in Andersson's pool, against his gun. Not a
 * separate model: the same numbers the model uses (its starting probabilities for Andersson and for someone with an
 * illegal .357, the weapon type and the untested gun), only counted as guns (handover.test.ts checks they agree).
 */
export const competingGuns: CalcTree<Text> = {
  id: 'competing_guns',
  title: tx('Illegal .357s in the vicinity', 'Illegala .357:or i närheten'),
  description: tx(
    'The guns that compete with Andersson’s: illegal .357s held by a male who could have planned the murder.',
    'Vapnen som konkurrerar med Anderssons: illegala .357:or hos en man som kan ha planerat mordet.',
  ),
  steps: [
    {
      op: 'product',
      title: tx('Illegal .357s held by someone who could have planned it', 'Illegala .357:or hos någon som kan ha planerat det'),
      unit: 'guns',
      branches: [
        {
          steps: [
            { op: 'start', title: tx('People who could have planned it', 'Personer som kan ha planerat det'), value: { ref: people.id }, unit: 'people' },
            { op: 'divide', title: tx('Their share of Stockholm’s men', 'Deras andel av Stockholms män'), by: { input: 'men_stockholm' }, unit: 'probability' },
            { op: 'times', title: tx('With no alibi', 'Utan alibi'), by: { input: 'share_living_alone' } },
          ],
        },
        { steps: [{ op: 'start', title: tx('Illegal .357s in Stockholm', 'Illegala .357:or i Stockholm'), value: { ref: 'illegal_357s' }, unit: 'guns' }] },
      ],
    },
  ],
}

/** Why none of the other owners is not counted as never: one more holdout and two more owners are added. */
export const HOLDOUT_LINE = tx(
  'None of the {{innocent_holdouts_total}} other owners held out. That makes holding out rare, not impossible, so we count one more holdout and one more owner who showed up (Laplace’s rule of succession):',
  'Ingen av de {{innocent_holdouts_total}} andra ägarna höll sig undan. Det gör det ovanligt att hålla sig undan, inte omöjligt, så vi räknar en till som höll sig undan och en till som kom (Laplaces successionsregel):',
)

export const gunWithHoldout: CalcTree<Text> = {
  id: 'gun_with_holdout',
  title: tx('Probability the murder weapon was Andersson’s gun, given he never had it test-fired', 'Sannolikhet att mordvapnet var Anderssons vapen, givet att han aldrig lät provskjuta det'),
  titleOff: tx('Probability the murder weapon was Andersson’s gun, counting every gun as equal', 'Sannolikhet att mordvapnet var Anderssons vapen, om alla vapen räknas som lika'),
  description: tx(
    'If one of the competing guns was used, Andersson must also, innocent, be the rare owner who kept his gun from the test. So each competing gun counts only that much. Before the witness description, the ammunition and his behaviour.',
    'Om ett av de konkurrerande vapnen användes måste Andersson dessutom, oskyldig, vara den ovanliga ägaren som höll sitt vapen borta från provet. Så varje konkurrerande vapen räknas bara så mycket. Före signalementet, ammunitionen och hans beteende.',
  ),
  steps: [
    {
      op: 'share',
      title: tx('', ''),
      line: tx(
        'His chance is his gun’s part of all the weight.',
        'Hans chans är hans vapens del av all vikt.',
      ),
      unit: 'probability',
      branches: [
        { title: tx('Case: Andersson did it', 'Fall: Andersson gjorde det'), steps: [{ op: 'start', title: tx('His gun', 'Hans vapen'), line: tx('Weight 1: if he did it, his gun going untested is what you’d expect.', 'Vikt 1: om han gjorde det är det väntat att hans vapen förblev oprovskjutet.'), value: 1, unit: '' }] },
        { title: tx('Case: an illegal gun, Andersson innocent yet refused testing', 'Fall: ett illegalt vapen, Andersson oskyldig men vägrade ändå provskjutning'), steps: [
    {
      op: 'product',
      title: tx('Weight of “an illegal gun nearby was used”', 'Vikt för ”ett illegalt vapen i närheten användes”'),
      line: tx(
        'If one of these was used, Andersson, innocent, must still have avoided the test. So each counts only as much as that likelihood.',
        'Om ett av dessa användes måste Andersson, oskyldig, ändå ha undvikit provet. Så vart och ett räknas bara så mycket som den rimligheten.',
      ),
      unit: '',
      branches: [
        {
          steps: [
            { op: 'beta', title: tx('Likelihood an innocent owner avoids the test-firing', 'Rimlighet för att en oskyldig ägare undviker provskjutningen'), evidence: 'a_untested_gun', line: HOLDOUT_LINE, where: { x: tx('other owners who never had their .357 tested', 'andra ägare som aldrig fick sin .357 provskjuten'), n: tx('other licensed Stockholm .357 owners', 'andra licensierade .357-ägare i Stockholm') }, count: 'innocent_holdouts', unit: 'probability' },
          ],
        },
        { steps: [{ op: 'start', title: tx('Illegal .357s in the vicinity', 'Illegala .357:or i närheten'), value: { ref: competingGuns.id }, unit: 'guns' }] },
      ],
    },
        ] },
      ],
    },
  ],
}

/** The same numbers as the trees, for the model. */
/** A shared calculation's value, worked out by its tree: the model uses the same numbers the page draws, with no copy to drift. */

export const FACTS: FactSection[] = [
  { title: tx('People who could have been the killer', 'Personer som kan ha varit gärningsmannen'), trees: [people, street] },
  { title: tx('Guns', 'Vapen'), trees: [illegal357, borrowed357, unlicensed357, stockholmHandguns] },
  { title: tx('Was the murder weapon Andersson’s gun?', 'Var mordvapnet Anderssons vapen?'), trees: [competingGuns, gunWithHoldout], columns: 'minmax(0, 1fr)' },
  { title: tx('Plot', 'Konspiration'), trees: [plot, plotHandgun, plotAnderssonGun], columns: 'repeat(3, minmax(0, 1fr))' },
]

/** The probability the killer acted alone, not as part of a plot: every lone case is × it. */
const actedAlone: Step<Text> = {
  op: 'times',
  title: tx('Acted alone', 'Agerade ensam'),
  line: tx('The killer acted alone, not as part of a plot.', 'Gärningsmannen agerade ensam, inte som del av en konspiration.'),
  by: { ref: plot.id, oneMinus: true },
}

/** The step in a lone case's starting chain that is its share of the people who could have done it. */
export const oneOfId = (hypId: string) => `one_of_${hypId}`

/** The lone cases with a share of their own; whoever is left is "someone else". */
const LONE_NAMED = ['andersson_alone', 'pettersson_alone', 'engstrom_alone', 'other_local_owner', 'illegal_357_holder']

/**
 * The other licensed .357 owners nearby, as a share of the people who could have planned it: the licensed .357s
 * in Stockholm, times the local share, less Andersson's own, over that count.
 */
export const OTHER_LOCAL_OWNERS: Chain<Text> = {
  steps: [
    { op: 'start', title: tx('Licensed .357s in Stockholm', 'Licensierade .357:or i Stockholm'), value: { input: 'licensed_357_stockholm' }, unit: 'guns' },
    { op: 'times', title: tx('Local share', 'Lokal andel'), by: { input: 'local_share_of_county' } },
    { op: 'minus', title: tx('Less Andersson’s own', 'Minus Anderssons eget'), by: 1 },
    { op: 'max', title: tx('None below zero', 'Inte under noll'), by: 0 },
    { op: 'divide', title: people.title, by: { ref: people.id }, unit: 'probability' },
  ],
}

/**
 * A case's starting probability. A suspect: the count he belongs to (from above), then that he is the one among
 * them, with why he is in the count: 1 in that many; then that he acted alone. The other lone cases: their own share
 * of the people, and the rest of them; the plots: from the plot. Every case has one, so the whole prior is a calculation.
 */
export function startChain(hypId: string, items: EvidenceItem[]): Chain<Text> {
  // A plot: with Andersson's gun (Andersson hired), or not (an unknown assassin).
  const plotStart = { op: 'start' as const, title: plot.title, value: { ref: plot.id }, unit: 'probability' }
  if (hypId === 'other_plot')
    return {
      steps: [
        plotStart,
        {
          op: 'times',
          title: tx('Not with Andersson’s gun', 'Inte med Anderssons vapen'),
          line: tx('That is its own case: Andersson hired.', 'Det är ett eget fall: Andersson inhyrd.'),
          by: { ref: plotAnderssonGun.id, oneMinus: true },
        },
      ],
    }
  if (hypId === 'other_local_owner') return { steps: [...OTHER_LOCAL_OWNERS.steps.map((s, n, all) => (n === all.length - 1 ? { ...s, id: oneOfId(hypId) } : s)), actedAlone] }
  if (hypId === 'illegal_357_holder') return { steps: [{ op: 'start', id: oneOfId(hypId), title: illegal357.title, value: { ref: illegal357.id }, unit: 'probability' }, actedAlone] }
  if (hypId === 'someone_else_lone')
    return {
      steps: [
        {
          op: 'sum',
          id: oneOfId(hypId),
          title: tx('Rest of the pool', 'Resten av urvalet'),
          unit: 'probability',
          branches: [
            { steps: [{ op: 'start', title: tx('Everyone', 'Alla'), value: 1, unit: 'probability' }] },
            ...LONE_NAMED.map((h) => ({ negate: true, steps: [{ op: 'start' as const, title: HYPOTHESIS_NAME[h], value: { ref: oneOfId(h) }, unit: 'probability' }] })),
          ],
        },
        actedAlone,
      ],
    }
  const who: Record<string, { suspect: string; count: 'people' | 'street'; items: string[] }> = {
    andersson_alone: { suspect: 'andersson', count: 'people', items: ['a_lived_nearby'] },
    pettersson_alone: { suspect: 'pettersson', count: 'people', items: ['p_presence'] },
    engstrom_alone: { suspect: 'engstrom', count: 'street', items: ['e_presence'] },
  }
  const w = who[hypId]
  if (!w) throw new Error(`No starting probability for "${hypId}"`)
  const lines: Line<Text>[] = w.items
    .map((id) => items.find((i) => i.id === id))
    .filter((i) => !!i)
    .map((i) => ({ label: i.short, text: ITEM_ARGUMENT[i.id]?.[w.suspect] ?? i.description, link: i.id }))
  const from = FACTS.flatMap((s) => s.trees).find((t) => t.id === w.count)!
  const alone: Step<Text>[] = [
    { op: 'start', title: from.title, value: { ref: w.count }, unit: 'people' },
    { op: 'reciprocal', id: oneOfId(hypId), title: tx('The suspect is the one among them', 'Den misstänkte är den ende bland dem'), lines, unit: 'probability' },
    actedAlone,
  ]
  // Andersson shot him: alone, or in a plot that used his gun, with him the shooter. Nothing yet says he was a hired
  // gunman, so the plot is not a case of its own (with likelihoods of its own); it only adds to his start.
  if (hypId === 'andersson_alone')
    return {
      steps: [
        {
          op: 'sum',
          title: tx('Alone, or in a plot with his gun', 'Ensam, eller i en konspiration med hans vapen'),
          unit: 'probability',
          branches: [
            { title: tx('Alone', 'Ensam'), steps: alone },
            { id: 'andersson_plot_start', title: tx('In a plot, with his gun', 'I en konspiration, med hans vapen'), steps: [plotStart, { op: 'times', title: plotAnderssonGun.title, by: { ref: plotAnderssonGun.id } }] },
          ],
        },
      ],
    }
  return { steps: alone }
}
