/**
 * The model built from docs/evidence.json (the handover's data file).
 * Texts, parameters, presets, hypotheses and items come from the JSON; the formulas of the
 * set-A items are written out here, by item id, following the "formula" text in the JSON.
 */
import data from '../../../../docs/evidence.json'
import { BRANCH_NAME, EXTRA_PARAMS, HYPOTHESIS_NAME, HYPOTHESIS_SHORT, ITEM_SHORT, ITEM_SUMMARY, ITEM_SV, PARAM_TEXT, STATUS_SV } from '../data/texts'
import { PARAM_INFO } from '../data/info'
import { ageCalc, ageLikelihood, comparedAge } from './age'
import { tx, type Text } from '../i18n'
import { evaluateTrees, refsFrom, totalOf } from '@repo/calc'
import { competingGuns, FACTS, illegal357 as ILLEGAL_TREE, plotGunCalc, plotHandgunShare, plotUsedAnderssonsGun, pPlot, startChain, stockholmHandgunCount, street as STREET_TREE } from './counts'
import { ammoCalc, ammoFactor } from './ammo'
import { holdoutCalc, holdoutShare } from './holdout'
import { heightCalc, heightLikelihood, suspectHeight, type HeightSuspect } from './height'
import { and, leaf, or, rest, type Term } from './terms'
import { REFERENCE } from './personGraph'
import { flattenTree, PRIOR_STEPS, type EvidenceItem, type Hypothesis, type Input, type Model, type PerHypothesisTerm, type Status, type TreeMember, type Values } from './types'

/**
 * The tree's groups. Each group is a named value, like brackets around its boxes: the title names it,
 * the description says what it is, and the number at its bottom is its value.
 */
const COMBINED = (what: string, vad: string) =>
  tx(
    `${what} together: how many times likelier (×) or less likely (÷) all of it is if he was the killer than if it was someone with an illegal .357 (every factor compares with that same case). The probability is multiplied by it.`,
    `${vad} tillsammans: hur många gånger troligare (×) eller mindre troligt (÷) allt detta är om han var gärningsmannen än om det var någon med en illegal .357 (varje faktor jämförs med samma fall). Sannolikheten multipliceras med det.`,
  )
const TREE: TreeMember[] = [
  {
    id: 'pool',
    title: tx(
      'Probability it was the suspect, out of all the people who could have planned the murder within a couple of hours',
      'Sannolikhet att det var den misstänkte, av alla som kan ha planerat mordet inom ett par timmar',
    ),
    description: tx(
      'Before any evidence: 1 divided by the number of people who could have planned the murder within a couple of hours.',
      'Före all bevisning: 1 delat med antalet personer som kan ha planerat mordet inom ett par timmar.',
    ),
    members: [PRIOR_STEPS],
  },
  {
    id: 'description',
    title: tx('How well the witness description fits him', 'Hur väl vittnenas signalement stämmer på honom'),
    description: COMBINED('Age, height and clothing', 'Ålder, längd och klädsel'),
    short: tx('Age, height and clothing.', 'Ålder, längd och klädsel.'),
    members: ['age', 'height', 'clothing'],
  },
  {
    id: 'gun',
    title: tx('How well the gun evidence fits him', 'Hur väl vapenbevisningen stämmer på honom'),
    description: COMBINED('The weapon type, the untested gun and the ammunition', 'Vapentypen, det oprovskjutna vapnet och ammunitionen'),
    short: tx('The weapon type, the untested gun and the ammunition.', 'Vapentypen, det oprovskjutna vapnet och ammunitionen.'),
    members: ['weapon_type', 'a_untested_gun', 'a_ammo'],
  },
  {
    id: 'behaviour',
    title: tx('How well the behaviour after the murder fits him', 'Hur väl beteendet efter mordet stämmer på honom'),
    description: COMBINED('The board-meeting absence and the suicide', 'Frånvaron från styrelsemötena och självmordet'),
    short: tx('The board-meeting absence and the suicide.', 'Frånvaron från styrelsemötena och självmordet.'),
    members: ['a_board_absence', 'a_suicide'],
  },
]

/** The suspects with a tab, in tab order, and their names. */
const SUSPECTS = ['andersson', 'engstrom', 'pettersson']
const NAME: Record<string, string> = { andersson: 'Andersson', engstrom: 'Engström', pettersson: 'Pettersson' }

/** Counted evidence (its own factor in the tree), in the order it is computed. */
const countedItems = () => items.filter((i) => i.set === 'A' && i.breakdown)
/** A suspect's own counted evidence: items about him only. */
const ownItems = (s: string) =>
  countedItems()
    .filter((i) => i.appliesTo !== 'shared' && i.appliesTo.length === 1 && i.appliesTo[0] === s)
    .map((i) => i.id)
/** Shared counted evidence outside the witness description (the weapon type). */
const sharedRest = () =>
  countedItems()
    .filter((i) => i.appliesTo === 'shared' && !flattenTree([TREE[1]]).includes(i.id))
    .map((i) => i.id)

/** How a suspect's own evidence is laid out in his tab. Missing: the shared rest, then his own items, as plain boxes. */
const OWN_LAYOUT: Record<string, TreeMember[]> = { andersson: [TREE[2], TREE[3]] }

/**
 * The evidence about the other suspects, in one node: a node per other suspect with counted evidence
 * of his own, each collapsed (the user asked). Whatever points to another suspect points away from this one.
 */
function otherSuspects(s: string): TreeMember[] {
  const nodes: TreeMember[] = SUSPECTS.filter((t) => t !== s && ownItems(t).length > 0).map((t) => ({
    id: `about_${t}`,
    title: tx(`How well the evidence about ${NAME[t]} fits him`, `Hur väl bevisningen om ${NAME[t]} stämmer på honom`),
    description: tx(
      `The evidence that is about ${NAME[t]} only. Whatever points to ${NAME[t]} points away from him: how many times likelier (×) or less likely (÷) all of it is if he was the killer than if it was someone with an illegal .357 (every factor compares with that same case).`,
      `Bevisningen som bara gäller ${NAME[t]}. Det som pekar mot ${NAME[t]} pekar bort från honom: hur många gånger troligare (×) eller mindre troligt (÷) allt detta är om han var gärningsmannen än om det var någon med en illegal .357 (varje faktor jämförs med samma fall).`,
    ),
    short: tx(`Whatever points to ${NAME[t]} points away from him.`, `Det som pekar mot ${NAME[t]} pekar bort från honom.`),
    members: ownItems(t),
    collapsed: true,
  }))
  if (nodes.length === 0) return []
  return [
    {
      id: 'other_suspects',
      title: tx('How well the evidence about the other suspects fits him', 'Hur väl bevisningen om de andra misstänkta stämmer på honom'),
      description: tx(
        'The evidence about each of the other suspects, together: how many times likelier (×) or less likely (÷) all of it is if he was the killer than if it was someone with an illegal .357 (every factor compares with that same case). The probability is multiplied by it.',
        'Bevisningen om var och en av de andra misstänkta, tillsammans: hur många gånger troligare (×) eller mindre troligt (÷) allt detta är om han var gärningsmannen än om det var någon med en illegal .357 (varje faktor jämförs med samma fall). Sannolikheten multipliceras med det.',
      ),
      short: tx('Evidence about each of the others.', 'Bevisning om var och en av de andra.'),
      members: nodes,
      collapsed: true,
    },
  ]
}

/** A suspect's tree: the starting probability, the witness description, his own evidence, then the other suspects'. */
/** Engström's starting probability: his pool is the people who could have shot Palme on first sight, not those who planned it. */
const STREET_POOL: TreeMember = {
  id: 'pool',
  title: tx(
    'Probability it was the suspect, out of all the people who could have shot him on first sight',
    'Sannolikhet att det var den misstänkte, av alla som kan ha skjutit honom när de först såg honom',
  ),
  description: tx(
    'Before any evidence: 1 divided by the number of people who could have shot him on first sight.',
    'Före all bevisning: 1 delat med antalet personer som kan ha skjutit honom när de först såg honom.',
  ),
  members: [PRIOR_STEPS],
}
const POOL_OF: Partial<Record<string, TreeMember>> = { engstrom: STREET_POOL }

/** The unknown assassin's starting probability: that it was a plot, with someone other than Andersson as the shooter. */
const PLOT_START: TreeMember = {
  id: 'pool',
  title: tx('Probability it was a plot, with an unknown assassin', 'Sannolikhet att det var en konspiration, med en okänd lönnmördare'),
  description: tx(
    'Before any evidence: how often attacks on well-known leaders were plots, and that the shooter was not Andersson.',
    'Före all bevisning: hur ofta attacker mot välkända ledare var konspirationer, och att skytten inte var Andersson.',
  ),
  members: [PRIOR_STEPS],
}

/** Andersson as a hired gunman: a plot that used his gun. */
const HIRED_START: TreeMember = {
  id: 'pool',
  title: tx('Probability it was a plot, with Andersson’s gun', 'Sannolikhet att det var en konspiration, med Anderssons vapen'),
  description: tx(
    'Before any evidence: how often attacks on well-known leaders were plots, and that the plot used his gun (he shot, or someone he gave it to).',
    'Före all bevisning: hur ofta attacker mot välkända ledare var konspirationer, och att konspirationen använde hans vapen (han sköt, eller någon han gav det till).',
  ),
  members: [PRIOR_STEPS],
}

/** By suspect: the boxes that start folded in his tree. The reader can unfold them. */
const FOLDED: Record<string, string[]> = {
  andersson: [competingGuns.id],
}
const foldedFor = (hypId: string): string[] => FOLDED[hypotheses.find((h) => h.id === hypId)?.suspect ?? ''] ?? []

function treeFor(hypId: string): TreeMember[] {
  if (hypId === 'other_plot') return [PLOT_START, ...TREE.slice(1)]
  if (hypId === 'andersson_hired') return [HIRED_START, ...treeFor('andersson_alone').slice(1)]
  const s = hypotheses.find((h) => h.id === hypId)?.suspect
  if (!s) return TREE
  return [POOL_OF[s] ?? TREE[0], TREE[1], ...(OWN_LAYOUT[s] ?? [...sharedRest(), ...ownItems(s)]), ...otherSuspects(s)]
}

/** Box titles in the tree: each says what the box's number is (how well that evidence fits him). */
const TREE_TITLES: Record<string, Text> = {
  age: tx('How well his age fits', 'Hur väl hans ålder stämmer'),
  height: tx('How well his height fits', 'Hur väl hans längd stämmer'),
  clothing: tx('How well his clothing fits', 'Hur väl hans klädsel stämmer'),
  weapon_type: tx('How well a .357 fits him', 'Hur väl en .357 stämmer på honom'),
  a_untested_gun: tx('How well Andersson’s untested gun fits him', 'Hur väl Anderssons oprovskjutna vapen stämmer på honom'),
  a_ammo: tx('How well the Metal Piercing ammunition fits Andersson', 'Hur väl Metal Piercing-ammunitionen stämmer på Andersson'),
  a_range_quit: tx('How well Andersson quitting the range fits him', 'Hur väl att Andersson slutade skjuta stämmer på honom'),
  a_board_absence: tx('How well Andersson’s absence from the board meetings fits him', 'Hur väl Anderssons frånvaro från styrelsemötena stämmer på honom'),
  a_suicide: tx('How well Andersson’s suicide fits him', 'Hur väl Anderssons självmord stämmer på honom'),
}
/** Titles of the box before each comparison: how likely the evidence is if he was the killer. */
const LIKELIHOOD_TITLES: Record<string, Text> = {
  age: tx('Likelihood of the described age, if he did it', 'Rimlighet för den beskrivna åldern, om han gjorde det'),
  height: tx('Likelihood of the described height, if he did it', 'Rimlighet för den beskrivna längden, om han gjorde det'),
  clothing: tx('Likelihood of the described clothing, if he did it', 'Rimlighet för den beskrivna klädseln, om han gjorde det'),
  weapon_type: tx('Likelihood he had a .357', 'Rimlighet för att han hade en .357'),
  a_untested_gun: tx('Likelihood of Andersson’s gun going untested, if he did it', 'Rimlighet för att Anderssons vapen förblev oprovskjutet, om han gjorde det'),
  a_ammo: tx('Likelihood the killer had Metal Piercing rounds, if it was Andersson', 'Rimlighet för att gärningsmannen hade Metal Piercing-patroner, om det var Andersson'),
  a_range_quit: tx('Likelihood of Andersson quitting the range, if he did it', 'Rimlighet för att Andersson slutade skjuta, om han gjorde det'),
  a_board_absence: tx('Likelihood of Andersson’s absence from the board meetings, if he did it', 'Rimlighet för Anderssons frånvaro från styrelsemötena, om han gjorde det'),
  a_suicide: tx('Likelihood of Andersson’s suicide, if he did it', 'Rimlighet för Anderssons självmord, om han gjorde det'),
}
const STATUS_OF: Record<string, Status> = {
  sourced: 'sourced',
  'sourced (stand-in)': 'standin',
  'rough estimate': 'rough',
  guess: 'guess',
  check: 'check',
  'source needed': 'needed',
}

/** Suspect id used in the app, from the JSON's suspect name ("Engstrom" → "engstrom"). */
export const suspectId = (name: string) => name.toLowerCase()

/** Illegal .357s in Stockholm is calculated (see counts.ts), not set; these are the inputs it comes from. */
const ILLEGAL_INPUTS = ['illegal_guns_sweden', 'illegal_handgun_share', 'licensed_handguns_sweden', 'licensed_357_stockholm']
/** Engström's street pool is calculated too (see counts.ts), from these. */
const STREET_INPUTS = ['people_out_near_scene', 'share_men', 'share_alone']
const derive = (v: Values): Values => {
  const r = evaluateTrees([ILLEGAL_TREE, STREET_TREE], v)
  return { ...v, illegal_357_stockholm: refsFrom(r)('illegal_357s').value, street_pool_men: r.street.value }
}
/** A given male had an illegal .357: illegal .357s per male, from the shared calculation (the tabs draw it inline). */
const illegalPerMan = (v: Values) =>
  leaf(tx('Had an illegal .357: illegal .357s per male', 'Hade en illegal .357: illegala .357:or per man'), v.illegal_357_stockholm / v.men_stockholm, {
    input: [...ILLEGAL_INPUTS, 'men_stockholm'],
    calc: ILLEGAL_TREE.id,
  })
const CALCULATED = new Set(['illegal_357_stockholm', 'street_pool_men'])
const withoutIllegal = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).filter(([k]) => !CALCULATED.has(k)))

const inputs: Input[] = [
  ...data.global_parameters
    .filter((p) => !CALCULATED.has(p.name))
    .map((p) => ({
      id: p.name,
      label: PARAM_TEXT[p.name]?.label ?? p.name,
      value: p.value ?? NaN,
      unit: p.unit || undefined,
      status: STATUS_OF[p.label] ?? 'needed',
      source: tx(p.source, PARAM_TEXT[p.name]?.sourceSv ?? p.source),
    })),
  ...EXTRA_PARAMS,
].map((i) => ({ ...i, info: PARAM_INFO[i.id] }))

const hypotheses: Hypothesis[] = data.hypotheses.map((h) => ({
  id: h.id,
  name: HYPOTHESIS_NAME[h.id] ?? h.id,
  short: HYPOTHESIS_SHORT[h.id] ?? h.id,
  branch: h.branch,
  suspect: h.suspect ? suspectId(h.suspect) : undefined,
}))

const isAndersson = (h: string) => h === 'andersson_alone' || h === 'andersson_hired'

/** One term per hypothesis. */
const each = (f: (h: string) => Term): PerHypothesisTerm => Object.fromEntries(hypotheses.map((h) => [h.id, f(h.id)]))

const PLOT_INPUTS = ['leader_attacks_plots', 'leader_attacks']
const HIRED_INPUTS = ['leader_attacks_handgun', 'leader_attacks', 'plot_uses_registered_gun', 'men_stockholm', 'share_men', 'sweden_population', 'licensed_handguns_sweden']

// Age is not in the pool: it is counted once, in the Age evidence.
const POOL_INPUTS = ['people_within_reach', 'share_men', 'share_living_alone']

function prior(v: Values): PerHypothesisTerm {
  const pool = v.people_within_reach * v.share_men * v.share_living_alone
  const localOwners = v.licensed_357_stockholm * v.local_share_of_county * v.share_living_alone
  const plot = leaf('P(plot)', pPlot(v), { input: PLOT_INPUTS })
  const lone = rest(tx('Lone gunman: 1 − P(plot)', 'Ensam gärningsman: 1 − P(konspiration)'), [plot])
  const oneOfPool = tx('One male in the pool: 1 / pool', 'En man i urvalet: 1 / urval')

  const a = leaf(oneOfPool, 1 / pool, { input: POOL_INPUTS })
  const p = leaf(oneOfPool, 1 / pool, { input: POOL_INPUTS })
  const e = leaf(tx('One of the men out near the corner: 1 / street pool', 'En av männen ute nära hörnet: 1 / gaturval'), 1 / v.street_pool_men, {
    input: STREET_INPUTS,
  })
  const owners = leaf(
    tx('Other local licensed owners: (N × local share × living alone − 1) / pool', 'Andra lokala licensägare: (N × lokal andel × ensamboende − 1) / urval'),
    Math.max(localOwners - 1, 0) / pool,
    { input: ['licensed_357_stockholm', 'local_share_of_county', 'share_living_alone', ...POOL_INPUTS] },
  )
  const illegal = illegalPerMan(v)
  const hired = leaf(tx('The plot used Andersson’s gun', 'Konspirationen använde Anderssons vapen'), plotUsedAnderssonsGun(v), { input: HIRED_INPUTS })
  const withinLone = (t: Term) => and(t.label, [lone, t])

  return {
    andersson_alone: withinLone(a),
    pettersson_alone: withinLone(p),
    engstrom_alone: withinLone(e),
    other_local_owner: withinLone(owners),
    illegal_357_holder: withinLone(illegal),
    someone_else_lone: withinLone(rest(tx('Rest of the pool', 'Resten av urvalet'), [a, p, e, owners, illegal])),
    andersson_hired: and(tx('Plot, with Andersson as shooter', 'Konspiration, med Andersson som skytt'), [plot, hired]),
    other_plot: and(tx('Plot, someone else', 'Konspiration, någon annan'), [plot, rest(tx('Not with Andersson’s gun', 'Inte med Anderssons vapen'), [hired])]),
  }
}

/** Formulas for the set-A items that multiply into the result. */
const BREAKDOWNS: Record<string, (v: Values) => PerHypothesisTerm> = {
  // Age is counted here only, not in the pool. Each witness's range as a curve, multiplied together
  // (src/model/age.ts): a suspect's likelihood is that at his apparent age, divided by its average over
  // Stockholm's men, so a given male averages 1.
  age: (v) => {
    const own: Record<string, ['andersson' | 'engstrom' | 'pettersson', string]> = {
      andersson_alone: ['andersson', 'andersson_looked_age_photo'],
      andersson_hired: ['andersson', 'andersson_looked_age_photo'],
      engstrom_alone: ['engstrom', 'engstrom_age'],
      pettersson_alone: ['pettersson', 'pettersson_age'],
    }
    return each((h) => {
      if (own[h]) {
        const [suspect, id] = own[h]
        const at = Math.round(comparedAge(v, suspect) * 10) / 10
        return leaf(tx(`The witnesses’ curves at ${at} ÷ the same averaged over Stockholm’s men`, `Vittnenas kurvor vid ${at} ÷ samma i snitt över Stockholms män`), ageLikelihood(v, suspect), {
          input: [id, 'age_witness_mean_error', 'age_witness_disagreement_sd'],
        })
      }
      return leaf(tx('A given male: the average, 1', 'En given man: genomsnittet, 1'), 1)
    })
  },

  // Height, like age: each witness's estimate as a curve, combined with their shared error (src/model/height.ts);
  // a suspect's likelihood is the curve at his height, divided by its average over men's heights, so a given male averages 1.
  height: (v) => {
    const own: Record<string, HeightSuspect> = {
      andersson_alone: 'andersson',
      andersson_hired: 'andersson',
      engstrom_alone: 'engstrom',
      pettersson_alone: 'pettersson',
    }
    const witnessInputs = ['height_witness_mean_error', 'height_witness_disagreement_sd', 'height_mean_cm', 'height_sd_cm']
    return each((h) => {
      const suspect = own[h]
      if (!suspect) return leaf(tx('A given male: the average, 1', 'En given man: genomsnittet, 1'), 1)
      const cm = suspectHeight(v, suspect)
      if (!Number.isFinite(cm)) return leaf(tx('Height not known: counted as a given male', 'Längden okänd: räknas som en given man'), 1, { input: [`${suspect}_height_cm`] })
      return leaf(tx(`The witnesses’ curve at ${cm} cm ÷ the same averaged over men’s heights`, `Vittnenas kurva vid ${cm} cm ÷ samma i snitt över mäns längder`), heightLikelihood(v, suspect), {
        input: [`${suspect}_height_cm`, ...witnessInputs],
      })
    })
  },

  // c = chance the killer wore the coat, judged from the witnesses alone (as if coats and jackets were equally common),
  // so k = c / (1 − c) is how many times likelier the witnesses' accounts are if he wore a coat. q = share of men out that
  // night wearing each (normalised to sum to 1). w = probability the suspect wore a coat that night, if he did it.
  // Compared with a given male: (w·k + (1 − w)) / (q_coat·k + q_jacket). While we don't know what he wore, w = q_coat, so 1.
  clothing: (v) => {
    const c = v.coat_prob
    const k = c / (1 - c)
    const qCoat = v.q_coat / (v.q_coat + v.q_jacket)
    const qJacket = v.q_jacket / (v.q_coat + v.q_jacket)
    const anyMale = qCoat * k + qJacket
    const fit = (woreCoatId: string) => {
      const w = v[woreCoatId]
      const input = ['coat_prob', woreCoatId, 'q_coat', 'q_jacket']
      return or(tx('(w · k + (1 − w)) / (q_coat · k + q_jacket)', '(w · k + (1 − w)) / (q_rock · k + q_jacka)'), [
        leaf(tx('Coat: w × k / (q_coat · k + q_jacket)', 'Rock: w × k / (q_rock · k + q_jacka)'), (w * k) / anyMale, { input }),
        leaf(tx('Jacket: (1 − w) / (q_coat · k + q_jacket)', 'Jacka: (1 − w) / (q_rock · k + q_jacka)'), (1 - w) / anyMale, { input }),
      ])
    }
    return each((h) => {
      if (isAndersson(h)) return fit('andersson_wore_coat')
      if (h === 'engstrom_alone') return fit('engstrom_wore_coat')
      if (h === 'pettersson_alone') return fit('pettersson_wore_coat')
      return leaf(tx('Unknown man: baseline', 'Okänd man: utgångsläge'), 1)
    })
  },

  weapon_type: (v) => {
    const illegal = illegalPerMan(v)
    const borrowed = leaf(tx('Borrowed a .357', 'Lånade en .357'), v.borrowed_357_chance, { input: 'borrowed_357_chance' })
    const noLicence = or(tx('Got hold of a .357 without a licence', 'Fick tag i en .357 utan licens'), [illegal, borrowed])
    return each((h) => {
      if (isAndersson(h)) return leaf(tx('Owns a Smith & Wesson .357', 'Äger en Smith & Wesson .357'), 1)
      if (h === 'other_local_owner') return leaf(tx('Owns a licensed .357', 'Äger en licensierad .357'), 1)
      if (h === 'illegal_357_holder') return leaf(tx('Has an illegal .357', 'Har en illegal .357'), 1)
      if (h === 'engstrom_alone' || h === 'pettersson_alone') return noLicence
      if (h === 'someone_else_lone')
        return leaf(tx('Borrowed a .357 (owners and illegal holders are their own leaves)', 'Lånade en .357 (ägare och illegala innehavare är egna löv)'), v.borrowed_357_chance, {
          input: 'borrowed_357_chance',
        })
      // A plot can use any weapon: a handgun at close range (rather than a rifle, a knife, a bomb), and then a .357.
      const handgun = leaf(
        tx('Used a handgun at close range: of the gun attacks like Palme’s, those with a handgun at close range', 'Använde ett handeldvapen på nära håll: av vapenattackerna som liknar Palmes, de med handeldvapen på nära håll'),
        plotHandgunShare(v),
        { input: ['leader_attacks_handgun', 'leader_attacks'] },
      )
      const a357 = leaf(
        tx(
          'The handgun was a .357: licensed .357s in Stockholm / licensed handguns in Stockholm (Sweden’s × Stockholm’s share of Sweden’s men)',
          'Handeldvapnet var en .357: licensierade .357:or i Stockholm / licensierade handeldvapen i Stockholm (Sveriges × Stockholms andel av Sveriges män)',
        ),
        v.licensed_357_stockholm / stockholmHandgunCount(v),
        { input: ['licensed_357_stockholm', 'licensed_handguns_sweden', 'men_stockholm', 'sweden_population', 'share_men'] },
      )
      return and(tx('Plot: chose a .357 revolver', 'Konspiration: valde en .357-revolver'), [handgun, a357])
    })
  },

  // How often an innocent owner holds out (q), measured on the other owners of the same list.
  a_untested_gun: (v) => {
    const x = v.innocent_holdouts
    const n = v[totalOf('innocent_holdouts')]
    const holdout = leaf(tx('If innocent: he is the rare owner who holds out (q)', 'Om oskyldig: han är den ovanliga ägaren som håller sig undan (q)'), holdoutShare(v).mean, {
      input: 'innocent_holdouts',
    })
    return each((h) => {
      if (isAndersson(h)) return leaf(tx('If guilty, his gun avoids the test and vanishes', 'Om skyldig undgår hans vapen provet och försvinner'), 1)
      // Another owner did it: Andersson still held out innocently, and the killer's own gun got past the test.
      if (h === 'other_local_owner')
        return and(tx('Andersson holds out innocently × the killer’s own gun got past the test', 'Andersson håller sig undan oskyldigt × gärningsmannens eget vapen tog sig förbi provet'), [
          holdout,
          or(tx('Their gun got past the test', 'Deras vapen tog sig förbi provet'), [
            leaf(tx('Among the other owners who held out: x/n', 'Bland de andra ägarna som höll sig undan: x/n'), n > 0 ? x / n : 0, {
              input: 'innocent_holdouts',
            }),
            and(tx('Handed in by the killer, then wrongly cleared', 'Inlämnat av gärningsmannen, sedan felaktigt avskrivet'), [
              leaf(tx('The killer hands in the gun he used', 'Gärningsmannen lämnar in vapnet han använde'), v.killer_hands_in_gun, { input: 'killer_hands_in_gun' }),
              leaf(tx('Tested but wrongly cleared', 'Provskjutet men felaktigt avskrivet'), v.test_clearance_error, { input: 'test_clearance_error' }),
            ]),
          ]),
        ])
      return holdout
    })
  },

  a_range_quit: (v) =>
    each((h) =>
      isAndersson(h) ? leaf(tx('If guilty: expected', 'Om skyldig: väntat'), 1) : leaf(tx('Timing by coincidence', 'Tidpunkten är en slump'), v.range_quit_timing, { input: 'range_quit_timing' }),
    ),

  // If the reports are wrong, the item says nothing (1 either way). If they are right: guilty, he stays away as expected;
  // not guilty, his only break in all his years on the board happens to start at the first meeting after the murder.
  a_board_absence: (v) =>
    each((h) => {
      const t = v.board_claim_true
      const meetings = v.board_meetings_per_year * v.board_years
      const ifTrue = isAndersson(h)
        ? leaf(tx('If guilty: stays away from the board after the murder', 'Om skyldig: håller sig borta från styrelsen efter mordet'), v.board_absence_if_guilty, {
            input: 'board_absence_if_guilty',
          })
        : leaf(
            tx('If not guilty: his one break happens to start at that meeting, one of all his board meetings', 'Om inte skyldig: hans enda uppehåll råkar börja vid just det mötet, ett av alla hans styrelsemöten'),
            meetings > 0 ? 1 / meetings : 1,
            { input: ['board_meetings_per_year', 'board_years'] },
          )
      return or(tx('Chance of the reported absence', 'Sannolikhet för den rapporterade frånvaron'), [
        and(tx('The reports are right', 'Uppgifterna stämmer'), [leaf(tx('The reports are right', 'Uppgifterna stämmer'), t, { input: 'board_claim_true' }), ifTrue]),
        rest(tx('The reports are wrong: says nothing', 'Uppgifterna stämmer inte: säger ingenting'), [leaf(tx('The reports are right', 'Uppgifterna stämmer'), t, { input: 'board_claim_true' })]),
      ])
    }),

  // Of those with a .357, who had Metal Piercing: Andersson a × m, anyone else the share s (as the reference), so 1.
  a_ammo: (v) =>
    each((h) =>
      isAndersson(h)
        ? leaf(tx('His access, times what the lead test leaves, over the share of .357 owners with it', 'Hans tillgång, gånger vad blytestet lämnar, delat med andelen .357-ägare med den'), ammoFactor(v), {
            input: ['mp_access_andersson', 'mp_lot_match', 'mp_share'],
          })
        : leaf(tx('No known access: like any .357 owner, 1', 'Ingen känd tillgång: som vilken .357-ägare som helst, 1'), 1),
    ),

  // Until all four probabilities are set, the item counts as ×1. Suicide that year × doing it while police are at the door.
  a_suicide: (v) => {
    const ids = ['suicide_if_guilty', 'suicide_if_innocent', 'suicide_at_door_if_guilty', 'suicide_at_door_if_innocent']
    const set = ids.every((id) => Number.isFinite(v[id]))
    return each((h) => {
      const [year, door] = isAndersson(h) ? ['suicide_if_guilty', 'suicide_at_door_if_guilty'] : ['suicide_if_innocent', 'suicide_at_door_if_innocent']
      if (!set) return leaf(tx('No values yet: not counted', 'Inga värden ännu: räknas inte'), 1, { input: [year, door] })
      return isAndersson(h)
        ? and(tx('If guilty: kills himself while police are at the door', 'Om skyldig: tar sitt liv medan polisen står vid dörren'), [
            leaf(tx('Suicide that year', 'Självmord det året'), v[year], { input: year }),
            leaf(tx('While police are at the door', 'Medan polisen står vid dörren'), v[door], { input: door }),
          ])
        : and(tx('If not guilty: kills himself while police are at the door', 'Om inte skyldig: tar sitt liv medan polisen står vid dörren'), [
            leaf(tx('Suicide that year', 'Självmord det året'), v[year], { input: year }),
            leaf(tx('While police are at the door', 'Medan polisen står vid dörren'), v[door], { input: door }),
          ])
    })
  },
}

/** Set-A items with no formula of their own, and where they are counted instead. */
const COUNTED_IN: Record<string, string> = {
  pool: 'prior',
  plot_base_rate: 'prior',
  no_alibi: 'prior',
  a_lived_nearby: 'prior',
  e_presence: 'prior',
  p_presence: 'prior',
  e_gun: 'weapon_type',
  p_gun: 'weapon_type',
}

/** Parameters each item uses, beyond those listed in evidence.json. */
const EXTRA_ITEM_INPUTS: Record<string, string[]> = {
  pool: POOL_INPUTS,
  plot_base_rate: PLOT_INPUTS,
  no_alibi: ['share_living_alone'],
  age: ['age_witness_mean_error', 'age_witness_disagreement_sd', 'andersson_looked_age_photo', 'engstrom_age', 'pettersson_age'],
  height: [
    'height_witness_mean_error',
    'height_witness_disagreement_sd',
    'height_mean_cm',
    'height_sd_cm',
    'andersson_height_cm',
    'engstrom_height_cm',
    'pettersson_height_cm',
  ],
  clothing: ['coat_prob', 'q_coat', 'q_jacket', 'andersson_wore_coat', 'engstrom_wore_coat', 'pettersson_wore_coat'],
  weapon_type: [...ILLEGAL_INPUTS, 'men_stockholm', 'borrowed_357_chance', 'leader_attacks_handgun', 'leader_attacks', 'licensed_handguns_sweden', 'sweden_population'],
  a_untested_gun: ['innocent_holdouts', 'killer_hands_in_gun'],
  a_ammo: ['mp_access_andersson', 'mp_lot_match', 'mp_share'],
  a_range_quit: ['range_quit_timing'],
  a_board_absence: ['board_claim_true', 'board_absence_if_guilty', 'board_meetings_per_year', 'board_years'],
  a_suicide: ['suicide_if_guilty', 'suicide_if_innocent', 'suicide_at_door_if_guilty', 'suicide_at_door_if_innocent'],
  e_presence: STREET_INPUTS,
  e_gun: [...ILLEGAL_INPUTS, 'men_stockholm', 'borrowed_357_chance'],
  p_gun: [...ILLEGAL_INPUTS, 'men_stockholm', 'borrowed_357_chance'],
}

const sv = (id: string, field: 'title' | 'description' | 'formula' | 'comment', en: string): Text => {
  const s = ITEM_SV[id]?.[field]
  return s === undefined ? en : tx(en, s)
}

const items: EvidenceItem[] = data.evidence.map((e) => {
  const listed = (e.inputs as { ref: string }[]).map((x) => x.ref)
  const ids = [...new Set([...listed, ...(EXTRA_ITEM_INPUTS[e.id] ?? [])])]
  return {
    id: e.id,
    short: ITEM_SHORT[e.id] ?? sv(e.id, 'title', e.title),
    title: sv(e.id, 'title', e.title),
    description: sv(e.id, 'description', e.description),
    summary: ITEM_SUMMARY[e.id],
    formula: sv(e.id, 'formula', e.formula),
    comment: sv(e.id, 'comment', e.comment),
    appliesTo: e.applies_to === 'shared' ? 'shared' : (e.applies_to as string[]).map(suspectId),
    set: e.set as 'A' | 'B',
    overlaps: e.overlaps,
    sources: e.sources,
    status: STATUS_SV[e.status] ? tx(e.status, STATUS_SV[e.status]) : e.status,
    inputs: ids,
    countedIn: e.set === 'A' ? COUNTED_IN[e.id] : undefined,
    breakdown: e.set === 'A' ? BREAKDOWNS[e.id] : undefined,
  }
})

export const handoverModel: Model = {
  reference: REFERENCE,
  branches: data.hypotheses
    .map((h) => h.branch)
    .filter((b, i, all) => all.indexOf(b) === i)
    .map((id) => ({ id, name: BRANCH_NAME[id] ?? id })),
  hypotheses,
  inputs,
  presets: [
    {
      id: 'realistic',
      name: tx('Realistic', 'Realistiskt'),
      note: tx('evidence.json defaults.', 'Standardvärdena i evidence.json.'),
      values: withoutIllegal(data.presets.realistic) as Values,
    },
  ],
  prior,
  facts: FACTS,
  derive,
  start: (hypId, v) => startChain(hypId, v, items),
  tree: TREE,
  treeFor,
  foldedFor,
  formulaCards: ['a_untested_gun', 'a_ammo'],
  itemCalc: (itemId, who, v) => {
    if (itemId === 'age' && (who === 'andersson' || who === 'engstrom' || who === 'pettersson')) return ageCalc(v, who)
    if (itemId === 'height' && (who === 'andersson' || who === 'engstrom' || who === 'pettersson')) return heightCalc(v, who)
    if (itemId === 'a_ammo' && who === 'andersson') return ammoCalc(v)
    if (itemId === 'a_untested_gun' && who === 'andersson') return holdoutCalc(v)
    if (itemId === 'weapon_type' && who === 'other_plot') return plotGunCalc()
    return undefined
  },
  treeTitles: TREE_TITLES,
  likelihoodTitles: LIKELIHOOD_TITLES,
  items,
}

/** All leaves for one suspect, e.g. Andersson alone + Andersson hired. */
export const leavesOf = (suspect: string) => hypotheses.filter((h) => h.suspect === suspect).map((h) => h.id)
