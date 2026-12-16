/**
 * The model built from docs/evidence.json (the handover's data file).
 * Texts, parameters, presets, hypotheses and items come from the JSON; the formulas of the
 * set-A items are written out here, by item id, following the "formula" text in the JSON.
 */
import data from '../../../../docs/evidence.json'
import { BRANCH_NAME, EXTRA_PARAMS, HYPOTHESIS_NAME, HYPOTHESIS_SHORT, ITEM_SHORT, ITEM_SUMMARY, ITEM_SV, PARAM_TEXT, STATUS_SV } from '../data/texts'
import { PARAM_INFO } from '../data/info'
import { RANGES } from '../data/ranges'
import { ageCalc } from './age'
import { tx, type Text } from '../i18n'
import { FACTS, plotGunCalc, startChain } from './counts'
import { AMMO_RANGE, ammoCalc } from './ammo'
import { HOLDOUT_RANGE, holdoutCalc } from './holdout'
import { heightCalc, suspectHeight } from './height'
import { modelTrees } from './ast'
import { LIKELIHOODS, scopeOf } from './likelihoods'
import { REFERENCE } from './personGraph'
import { flattenTree, PRIOR_STEPS, type EvidenceItem, type Hypothesis, type Input, type Model, type Status, type TreeMember, type Values } from './types'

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
  'no_alibi',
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
const countedItems = () => items.filter((i) => i.counted)
/** A suspect's own counted evidence: items about him only. */
const ownItems = (s: string) =>
  countedItems()
    .filter((i) => i.appliesTo !== 'shared' && i.appliesTo.length === 1 && i.appliesTo[0] === s)
    .map((i) => i.id)
/** Shared counted evidence outside the witness description (the weapon type). */
const sharedRest = () =>
  countedItems()
    .filter((i) => i.appliesTo === 'shared' && !flattenTree([TREE[1], TREE[2]]).includes(i.id))
    .map((i) => i.id)

/** How a suspect's own evidence is laid out in his tab. Missing: the shared rest, then his own items, as plain boxes. */
const OWN_LAYOUT: Record<string, TreeMember[]> = { andersson: [TREE[3], TREE[4]] }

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
/**
 * Andersson's starting probability: that he shot him, alone (out of the people who could have planned it) or in a
 * plot that used his gun. One case until something says he was a hired gunman; then the plot becomes a case again.
 */
const ANDERSSON_START: TreeMember = {
  id: 'pool',
  title: tx('Probability it was Andersson, before any evidence', 'Sannolikhet att det var Andersson, före all bevisning'),
  description: tx(
    'Alone, as one of the people who could have planned it within a couple of hours, or in a plot that used his gun, with him as the shooter.',
    'Ensam, som en av dem som kan ha planerat det inom ett par timmar, eller i en konspiration som använde hans vapen, med honom som skytt.',
  ),
  members: [PRIOR_STEPS],
}
const POOL_OF: Partial<Record<string, TreeMember>> = { engstrom: STREET_POOL, andersson: ANDERSSON_START }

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

function treeFor(hypId: string): TreeMember[] {
  if (hypId === 'other_plot') return [PLOT_START, ...TREE.slice(1)]
  const s = hypotheses.find((h) => h.id === hypId)?.suspect
  if (!s) return TREE
  return [POOL_OF[s] ?? TREE[0], TREE[1], TREE[2], ...(OWN_LAYOUT[s] ?? [...sharedRest(), ...ownItems(s)]), ...otherSuspects(s)]
}

/** Box titles in the tree: each says what the box's number is (how well that evidence fits him). */
const TREE_TITLES: Record<string, Text> = {
  no_alibi: tx('How well having no alibi fits him', 'Hur väl att han saknar alibi stämmer på honom'),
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
  no_alibi: tx('Likelihood of no alibi at 23:21, if he did it', 'Rimlighet för inget alibi kl. 23.21, om han gjorde det'),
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
].map((i) => ({ ...i, info: PARAM_INFO[i.id], range: RANGES[i.id] }))

const hypotheses: Hypothesis[] = data.hypotheses.map((h) => ({
  id: h.id,
  name: HYPOTHESIS_NAME[h.id] ?? h.id,
  short: HYPOTHESIS_SHORT[h.id] ?? h.id,
  branch: h.branch,
  suspect: h.suspect ? suspectId(h.suspect) : undefined,
}))

const PLOT_INPUTS = ['leader_attacks_plots', 'leader_attacks']

// Age is not in the pool: it is counted once, in the Age evidence.
const POOL_INPUTS = ['people_within_reach', 'share_men']

/** Set-A items with no formula of their own, and where they are counted instead. */
const COUNTED_IN: Record<string, string> = {
  pool: 'prior',
  plot_base_rate: 'prior',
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
  weapon_type: [...ILLEGAL_INPUTS, 'men_stockholm', 'crime_guns_borrowed', 'crime_guns_owned_unlicensed', 'leader_attacks_handgun', 'leader_attacks', 'licensed_handguns_sweden', 'sweden_population'],
  a_untested_gun: ['innocent_holdouts', 'killer_hands_in_gun'],
  a_ammo: ['mp_access_andersson', 'mp_lot_match', 'mp_share'],
  a_range_quit: ['range_quit_timing'],
  a_board_absence: ['board_claim_true', 'board_absence_if_guilty', 'board_meetings_per_year', 'board_years'],
  a_suicide: ['suicide_if_guilty', 'suicide_if_innocent', 'suicide_at_door_if_guilty', 'suicide_at_door_if_innocent'],
  e_presence: STREET_INPUTS,
  e_gun: [...ILLEGAL_INPUTS, 'men_stockholm', 'crime_guns_borrowed', 'crime_guns_owned_unlicensed'],
  p_gun: [...ILLEGAL_INPUTS, 'men_stockholm', 'crime_guns_borrowed', 'crime_guns_owned_unlicensed'],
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
    counted: e.set === 'A' && !!LIKELIHOODS[e.id],
  }
})

const branches = data.hypotheses
  .map((h) => h.branch)
  .filter((b, i, all) => all.indexOf(b) === i)
  .map((id) => ({ id, name: BRANCH_NAME[id] ?? id }))
const counted = countedItems().map((i) => i.id)
/** The cases whose start is drawn as its own calculation; the others show one box for it. */
const DRAWN_STARTS = new Set(['andersson_alone', 'pettersson_alone', 'engstrom_alone', 'other_plot'])

export const handoverModel: Model = {
  reference: REFERENCE,
  branches,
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
  facts: FACTS,
  trees: modelTrees({ hypotheses, branches, items, counted, reference: REFERENCE, shared: [...FACTS.flatMap((s) => s.trees), ...AMMO_RANGE, ...HOLDOUT_RANGE],
    start: (h) => startChain(h, items),
    likelihood: (item, h) => LIKELIHOODS[item](h),
    scope: scopeOf,
  }),
  counted,
  start: (hypId) => (DRAWN_STARTS.has(hypId) ? startChain(hypId, items) : undefined),
  tree: TREE,
  treeFor,
  formulaCards: ['a_untested_gun', 'a_ammo'],
  itemCalc: (itemId, who, v) => {
    if (itemId === 'age' && (who === 'andersson' || who === 'engstrom' || who === 'pettersson')) return ageCalc(who)
    // Drawn only once his height is known; until then the item counts him as a given male.
    if (itemId === 'height' && (who === 'andersson' || who === 'engstrom' || who === 'pettersson')) return Number.isFinite(suspectHeight(v, who)) ? heightCalc(who) : undefined
    if (itemId === 'a_ammo' && who === 'andersson') return ammoCalc()
    if (itemId === 'a_untested_gun' && who === 'andersson') return holdoutCalc()
    if (itemId === 'weapon_type' && who === 'other_plot') return plotGunCalc()
    return undefined
  },
  treeTitles: TREE_TITLES,
  likelihoodTitles: LIKELIHOOD_TITLES,
  items,
}

/** All leaves for one suspect, e.g. Andersson alone + Andersson hired. */
export const leavesOf = (suspect: string) => hypotheses.filter((h) => h.suspect === suspect).map((h) => h.id)