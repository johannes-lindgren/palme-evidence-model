/**
 * The model built from docs/evidence.json (the handover's data file).
 * Texts, parameters, presets, hypotheses and items come from the JSON; the formulas of the counted
 * items are written out in likelihoods.ts, by item id, following the "formula" text in the JSON.
 * Whether an item is counted is not in the JSON: it is read off the calculations (evidenceUse.ts).
 */
import data from '../../../../docs/evidence.json'
import { BRANCH_NAME, EXTRA_PARAMS, HYPOTHESIS_NAME, HYPOTHESIS_SHORT, ITEM_SHORT, ITEM_SUMMARY, ITEM_SV, PARAM_TEXT } from '../data/texts'
import { PARAM_REASONING } from '../data/reasoning'
import { WITNESS_AGE_INPUTS } from '../data/witnessAges'
import { WITNESS_HEIGHT_INPUTS } from '../data/witnessHeights'
import { RANGES } from '../data/ranges'
import { tx, type Text } from '../i18n'
import { FACTS, startChain } from './counts'
import { AMMO_RANGE } from './ammo'
import { HOLDOUT_RANGE } from './holdout'
import { modelTrees } from './ast'
import { evidenceUse } from './evidenceUse'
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
    title: tx('Prior probability: one of the possible planners', 'A priori-sannolikhet: en av de möjliga planerarna'),
    description: tx('Before any evidence, each possible planner counts the same.', 'Före all bevisning räknas varje möjlig planerare lika.'),
    members: [PRIOR_STEPS],
  },
  'no_alibi',
  {
    id: 'description',
    title: tx('Witness description', 'Vittnenas signalement'),
    description: COMBINED('Age, height and clothing', 'Ålder, längd och klädsel'),
    short: tx('Likelihood ratio of age, height and clothing.', 'Rimlighetskvot för ålder, längd och klädsel.'),
    members: ['age', 'height', 'clothing'],
  },
  {
    id: 'gun',
    title: tx('Gun evidence', 'Vapenbevisningen'),
    description: COMBINED('The weapon type, the untested gun, the gun never found and the ammunition', 'Vapentypen, det oprovskjutna vapnet, vapnet som aldrig hittats och ammunitionen'),
    short: tx('Likelihood ratio of the weapon type, the untested gun, the gun never found and the ammunition.', 'Rimlighetskvot för vapentypen, det oprovskjutna vapnet, vapnet som aldrig hittats och ammunitionen.'),
    members: ['weapon_type', 'a_untested_gun', 'a_gun_unfound', 'a_ammo'],
  },
  {
    id: 'behaviour',
    title: tx('Behaviour after the murder', 'Beteendet efter mordet'),
    description: COMBINED('The board-meeting absence and the suicide', 'Frånvaron från styrelsemötena och självmordet'),
    short: tx('Likelihood ratio of the board-meeting absence and the suicide.', 'Rimlighetskvot för frånvaron från styrelsemötena och självmordet.'),
    members: ['a_board_absence', 'a_suicide'],
  },
]

/** The suspects with a tab, in tab order, and their names. */
const SUSPECTS = ['andersson', 'engstrom', 'pettersson']
const NAME: Record<string, string> = { andersson: 'Andersson', engstrom: 'Engström', pettersson: 'Pettersson' }

/** Counted evidence (its own factor in the tree), in the order it is computed. */
const countedItems = () => listed.filter((i) => counted.includes(i.id))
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
    title: tx(`Evidence about ${NAME[t]}`, `Bevisningen om ${NAME[t]}`),
    description: tx(
      `The evidence that is about ${NAME[t]} only. Whatever points to ${NAME[t]} points away from him: how many times likelier (×) or less likely (÷) all of it is if he was the killer than if it was someone with an illegal .357 (every factor compares with that same case).`,
      `Bevisningen som bara gäller ${NAME[t]}. Det som pekar mot ${NAME[t]} pekar bort från honom: hur många gånger troligare (×) eller mindre troligt (÷) allt detta är om han var gärningsmannen än om det var någon med en illegal .357 (varje faktor jämförs med samma fall).`,
    ),
    short: tx(`Likelihood ratio. Whatever points to ${NAME[t]} points away from him.`, `Rimlighetskvot. Det som pekar mot ${NAME[t]} pekar bort från honom.`),
    members: ownItems(t),
    collapsed: true,
  }))
  if (nodes.length === 0) return []
  return [
    {
      id: 'other_suspects',
      title: tx('Evidence about the other suspects', 'Bevisningen om de andra misstänkta'),
      short: tx('Likelihood ratio.', 'Rimlighetskvot.'),
            members: nodes,
      collapsed: true,
    },
  ]
}

/** A suspect's tree: the starting probability, the witness description, his own evidence, then the other suspects'. */
/** Engström's starting probability: his pool is the people who could have shot Palme on first sight, not those who planned it. */
const STREET_POOL: TreeMember = {
  id: 'pool',
  title: tx('Prior probability: one of the possible street shooters', 'A priori-sannolikhet: en av de möjliga gatuskyttarna'),
  description: tx('Before any evidence, each possible street shooter counts the same.', 'Före all bevisning räknas varje möjlig gatuskytt lika.'),
  members: [PRIOR_STEPS],
}
/**
 * Andersson's starting probability: that he shot him, alone (out of the people who could have planned it) or in a
 * plot that used his gun. One case until something says he was a hired gunman; then the plot becomes a case again.
 */
const ANDERSSON_START: TreeMember = {
  id: 'pool',
  title: tx('Prior probability: Andersson', 'A priori-sannolikhet: Andersson'),
  description: tx(
    'Alone, as one of the possible planners, or as the shooter in a plot that used his gun.',
    'Ensam, som en av de möjliga planerarna, eller som skytt i en konspiration som använde hans vapen.',
  ),
  members: [PRIOR_STEPS],
}
const POOL_OF: Partial<Record<string, TreeMember>> = { engstrom: STREET_POOL, andersson: ANDERSSON_START }

/** The unknown assassin's starting probability: that it was a plot, with someone other than Andersson as the shooter. */
const PLOT_START: TreeMember = {
  id: 'pool',
  title: tx('Prior probability: plot, unknown assassin', 'A priori-sannolikhet: konspiration, okänd lönnmördare'),
  description: tx(
    'How often such attacks were plots, with someone other than Andersson shooting.',
    'Hur ofta sådana attacker var konspirationer, med någon annan än Andersson som skytt.',
  ),
  members: [PRIOR_STEPS],
}

function treeFor(hypId: string): TreeMember[] {
  if (hypId === 'other_plot') return [PLOT_START, ...TREE.slice(1)]
  const s = hypotheses.find((h) => h.id === hypId)?.suspect
  if (!s) return TREE
  return [POOL_OF[s] ?? TREE[0], TREE[1], TREE[2], ...(OWN_LAYOUT[s] ?? [...sharedRest(), ...ownItems(s)]), ...otherSuspects(s)]
}

/** Box titles in the tree: the piece of evidence, short. That the number is its likelihood ratio is in the box's description (and its badge, "× likelier"). */
const TREE_TITLES: Record<string, Text> = {
  no_alibi: tx('No alibi', 'Inget alibi'),
  age: tx('Age', 'Ålder'),
  height: tx('Height', 'Längd'),
  clothing: tx('Clothing', 'Klädsel'),
  weapon_type: tx('.357 revolver', '.357-revolver'),
  a_untested_gun: tx('Untested gun', 'Oprovskjutet vapen'),
  a_gun_unfound: tx('Gun never found', 'Vapnet aldrig hittat'),
  a_ammo: tx('Metal Piercing rounds', 'Metal Piercing-patroner'),
  a_board_absence: tx('Board-meeting absence', 'Frånvaro från styrelsemötena'),
  a_suicide: tx('Suicide', 'Självmord'),
}
/** Titles of the box before each comparison: how likely the evidence is if he was the killer. */
const LIKELIHOOD_TITLES: Record<string, Text> = {
  no_alibi: tx('Likelihood if he did it', 'Rimlighet om han gjorde det'),
  age: tx('Likelihood if he did it', 'Rimlighet om han gjorde det'),
  height: tx('Likelihood if he did it', 'Rimlighet om han gjorde det'),
  clothing: tx('Likelihood if he did it', 'Rimlighet om han gjorde det'),
  weapon_type: tx('Likelihood if he did it', 'Rimlighet om han gjorde det'),
  a_untested_gun: tx('Likelihood if he did it', 'Rimlighet om han gjorde det'),
  a_gun_unfound: tx('Likelihood if he did it', 'Rimlighet om han gjorde det'),
  a_ammo: tx('Likelihood if he did it', 'Rimlighet om han gjorde det'),
  a_board_absence: tx('Likelihood if he did it', 'Rimlighet om han gjorde det'),
  a_suicide: tx('Likelihood if he did it', 'Rimlighet om han gjorde det'),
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
  ...WITNESS_HEIGHT_INPUTS,
  ...WITNESS_AGE_INPUTS,
].map((i) => ({ ...i, reasoning: PARAM_REASONING[i.id], range: RANGES[i.id] }))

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

/** Parameters each item uses, beyond those listed in evidence.json. */
const EXTRA_ITEM_INPUTS: Record<string, string[]> = {
  pool: POOL_INPUTS,
  plot_base_rate: PLOT_INPUTS,
  no_alibi: ['share_living_alone'],
  age: [...WITNESS_AGE_INPUTS.map((i) => i.id), 'age_witness_mean_error', 'age_witness_disagreement_sd', 'andersson_looked_age_photo', 'engstrom_age', 'pettersson_age'],
  height: [
    ...WITNESS_HEIGHT_INPUTS.map((i) => i.id),
    'height_witness_mean_error',
    'height_witness_disagreement_sd',
    'height_mean_cm',
    'height_sd_cm',
    'andersson_height_cm',
    'engstrom_height_cm',
    'pettersson_height_cm',
  ],
  clothing: ['coat_prob', 'q_coat', 'q_jacket', 'andersson_wore_coat', 'engstrom_wore_coat', 'pettersson_wore_coat'],
  weapon_type: [...ILLEGAL_INPUTS, 'men_stockholm', 'crime_guns_borrowed', 'crime_guns_owned_unlicensed', 'leader_attacks_handgun', 'leader_attacks', 'licensed_handguns_sweden', 'sweden_population', 'local_share_of_county'],
  a_untested_gun: ['innocent_holdouts', 'killer_hands_in_gun'],
  a_gun_unfound: ['unfound_if_guilty', 'gun_leaves_circulation', 'gun_years_unfound', 'guns_seized_per_year', 'seized_share_shooting', 'criminal_guns_sweden_now'],
  a_ammo: ['mp_access_andersson', 'mp_lot_match', 'mp_share'],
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

/** The items as listed in evidence.json: what each is. Whether the model counts it comes from the calculations, below. */
const listed: EvidenceItem[] = data.evidence.map((e) => {
  const named = (e.inputs as { ref: string }[]).map((x) => x.ref)
  const ids = [...new Set([...named, ...(EXTRA_ITEM_INPUTS[e.id] ?? [])])]
  return {
    id: e.id,
    short: ITEM_SHORT[e.id] ?? sv(e.id, 'title', e.title),
    title: sv(e.id, 'title', e.title),
    description: sv(e.id, 'description', e.description),
    summary: ITEM_SUMMARY[e.id],
    formula: sv(e.id, 'formula', e.formula),
    comment: sv(e.id, 'comment', e.comment),
    appliesTo: e.applies_to === 'shared' ? 'shared' : (e.applies_to as string[]).map(suspectId),
    overlaps: e.overlaps,
    sources: e.sources,
    inputs: ids,
  }
})

const branches = data.hypotheses
  .map((h) => h.branch)
  .filter((b, i, all) => all.indexOf(b) === i)
  .map((id) => ({ id, name: BRANCH_NAME[id] ?? id }))
/** The items with a likelihood of their own (likelihoods.ts), in the order they multiply in. */
const counted = listed.filter((i) => !!LIKELIHOODS[i.id]).map((i) => i.id)
/** The whole model as calculations. */
const trees = modelTrees({
  hypotheses,
  branches,
  items: listed,
  counted,
  reference: REFERENCE,
  shared: [...FACTS.flatMap((s) => s.trees), ...AMMO_RANGE, ...HOLDOUT_RANGE],
  start: (h) => startChain(h, listed),
  likelihood: (item, h) => LIKELIHOODS[item](h),
  scope: scopeOf,
  // Grouped as each tab groups it: the model's own groups of evidence (evidence:<case>/<group>).
  layout: treeFor,
})
/** Each item with whether, and where, those calculations count it. */
const use = evidenceUse({ trees, hypotheses, counted })
const items: EvidenceItem[] = listed.map((i) => ({ ...i, counted: use[i.id]?.factor ?? false, countedIn: use[i.id]?.within ?? [] }))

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
  trees,
  counted,
  tree: TREE,
  treeFor,
  treeTitles: TREE_TITLES,
  likelihoodTitles: LIKELIHOOD_TITLES,
  items,
}

/** All leaves for one suspect, e.g. Andersson alone + Andersson hired. */
export const leavesOf = (suspect: string) => hypotheses.filter((h) => h.suspect === suspect).map((h) => h.id)