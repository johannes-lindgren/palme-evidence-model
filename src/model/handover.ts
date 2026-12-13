/**
 * The model built from docs/evidence.json (the handover's data file).
 * Texts, parameters, presets, hypotheses and items come from the JSON; the formulas of the
 * set-A items are written out here, by item id, following the "formula" text in the JSON.
 */
import data from '../../docs/evidence.json'
import { BRANCH_NAME, EXTRA_PARAMS, HYPOTHESIS_NAME, HYPOTHESIS_SHORT, ITEM_SHORT, ITEM_SUMMARY, ITEM_SV, PARAM_TEXT, STATUS_SV } from '../data/texts'
import { PARAM_INFO } from '../data/info'
import { ageCalc, ageLikelihood, comparedAge } from './age'
import { tx, type Text } from '../i18n'
import { evaluateTrees, refsFrom, type CalcTree } from '../calc'
import { FACTS, illegal357 as ILLEGAL_TREE, plotGunCalc, plotHandgunShare, plotUsedAnderssonsGun, pPlot, startChain, stockholmHandgunCount, street as STREET_TREE } from './counts'
import { normalCdf, normalPdf } from '../math'
import { and, leaf, or, rest, type Term } from './terms'
import { flattenTree, PRIOR_STEPS, type EvidenceItem, type ItemCalc, type Hypothesis, type Input, type Model, type PerHypothesisTerm, type Status, type TreeMember, type Values } from './types'

/**
 * The tree's groups. Each group is a named value, like brackets around its boxes: the title names it,
 * the description says what it is, and the number at its bottom is its value.
 */
const COMBINED = (what: string, vad: string) =>
  tx(
    `${what} together: how many times likelier (×) or less likely (÷) all of it is if he was the killer than if someone else was. The probability is multiplied by it.`,
    `${vad} tillsammans: hur många gånger troligare (×) eller mindre troligt (÷) allt detta är om han var gärningsmannen än om någon annan var det. Sannolikheten multipliceras med det.`,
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
    members: ['age', 'height', 'clothing'],
  },
  {
    id: 'gun',
    title: tx('How well the gun evidence fits him', 'Hur väl vapenbevisningen stämmer på honom'),
    description: COMBINED('The weapon type and the untested gun', 'Vapentypen och det oprovskjutna vapnet'),
    members: ['weapon_type', 'a_untested_gun'],
  },
  {
    id: 'behaviour',
    title: tx('How well the behaviour after the murder fits him', 'Hur väl beteendet efter mordet stämmer på honom'),
    description: COMBINED('Quitting the range, the suicide and the false alibi', 'Att han slutade skjuta, självmordet och det falska alibit'),
    members: ['a_range_quit', 'a_suicide', 'a_false_alibi'],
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
      `The evidence that is about ${NAME[t]} only. Whatever points to ${NAME[t]} points away from him: how many times likelier (×) or less likely (÷) all of it is if he was the killer than if someone else was.`,
      `Bevisningen som bara gäller ${NAME[t]}. Det som pekar mot ${NAME[t]} pekar bort från honom: hur många gånger troligare (×) eller mindre troligt (÷) allt detta är om han var gärningsmannen än om någon annan var det.`,
    ),
    members: ownItems(t),
    collapsed: true,
  }))
  if (nodes.length === 0) return []
  return [
    {
      id: 'other_suspects',
      title: tx('How well the evidence about the other suspects fits him', 'Hur väl bevisningen om de andra misstänkta stämmer på honom'),
      description: tx(
        'The evidence about each of the other suspects, together: how many times likelier (×) or less likely (÷) all of it is if he was the killer than if someone else was. The probability is multiplied by it.',
        'Bevisningen om var och en av de andra misstänkta, tillsammans: hur många gånger troligare (×) eller mindre troligt (÷) allt detta är om han var gärningsmannen än om någon annan var det. Sannolikheten multipliceras med det.',
      ),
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
  a_range_quit: tx('How well Andersson quitting the range fits him', 'Hur väl att Andersson slutade skjuta stämmer på honom'),
  a_suicide: tx('How well Andersson’s suicide fits him', 'Hur väl Anderssons självmord stämmer på honom'),
  a_false_alibi: tx('How well Andersson’s false alibi fits him', 'Hur väl Anderssons falska alibi stämmer på honom'),
}
/** Titles of the box before each comparison: how likely the evidence is if he was the killer. */
const LIKELIHOOD_TITLES: Record<string, Text> = {
  age: tx('Likelihood of the described age, if he did it', 'Rimlighet för den beskrivna åldern, om han gjorde det'),
  height: tx('Likelihood of the described height, if he did it', 'Rimlighet för den beskrivna längden, om han gjorde det'),
  clothing: tx('Likelihood of the described clothing, if he did it', 'Rimlighet för den beskrivna klädseln, om han gjorde det'),
  weapon_type: tx('Likelihood he had a .357', 'Rimlighet för att han hade en .357'),
  a_untested_gun: tx('Likelihood of Andersson’s gun going untested, if he did it', 'Rimlighet för att Anderssons vapen förblev oprovskjutet, om han gjorde det'),
  a_range_quit: tx('Likelihood of Andersson quitting the range, if he did it', 'Rimlighet för att Andersson slutade skjuta, om han gjorde det'),
  a_suicide: tx('Likelihood of Andersson’s suicide, if he did it', 'Rimlighet för Anderssons självmord, om han gjorde det'),
  a_false_alibi: tx('Likelihood of Andersson’s false alibi, if he did it', 'Rimlighet för Anderssons falska alibi, om han gjorde det'),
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
const NAMED = new Set(['andersson_alone', 'andersson_hired', 'engstrom_alone', 'pettersson_alone'])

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

  height: (v) => {
    const sw = v.height_witness_error_cm
    if (Number.isFinite(sw) && sw > 0) {
      // Planned version: witness error modelled as a normal curve.
      const own: Record<string, [number, string]> = {
        andersson_alone: [v.andersson_height_cm, 'andersson_height_cm'],
        andersson_hired: [v.andersson_height_cm, 'andersson_height_cm'],
        engstrom_alone: [v.engstrom_height_cm, 'engstrom_height_cm'],
        pettersson_alone: [Number.isFinite(v.pettersson_height_cm) ? v.pettersson_height_cm : v.height_witness_cm, 'pettersson_height_cm'],
      }
      return each((h) => {
        if (own[h]) {
          const [cm, id] = own[h]
          return leaf(tx(`N(witness; ${cm}, σ_w)`, `N(vittnen; ${cm}, σ_w)`), normalPdf(v.height_witness_cm, cm, sw), {
            input: [id, 'height_witness_cm', 'height_witness_error_cm'],
          })
        }
        return leaf(tx('Unknown man: N(witness; μ, √(σ² + σ_w²))', 'Okänd man: N(vittnen; μ, √(σ² + σ_w²))'), normalPdf(v.height_witness_cm, v.height_mean_cm, Math.hypot(v.height_sd_cm, sw)), {
          input: ['height_witness_cm', 'height_mean_cm', 'height_sd_cm', 'height_witness_error_cm'],
        })
      })
    }
    // Simple version: named suspects count as inside the range; an unknown man is inside with the population share.
    const share = normalCdf(v.height_range_max, v.height_mean_cm, v.height_sd_cm) - normalCdf(v.height_range_min, v.height_mean_cm, v.height_sd_cm)
    return each((h) =>
      NAMED.has(h)
        ? leaf(tx('Counted as inside the witnesses’ range (provisional)', 'Räknas som inom vittnenas spann (preliminärt)'), 1)
        : leaf(tx('Share of men inside the range: Φ((max−μ)/σ) − Φ((min−μ)/σ)', 'Andel män inom spannet: Φ((max−μ)/σ) − Φ((min−μ)/σ)'), share, {
            input: ['height_range_min', 'height_range_max', 'height_mean_cm', 'height_sd_cm'],
          }),
    )
  },

  clothing: (v) => {
    const c = v.coat_prob
    const fit = (coatId: string, jacketId: string) =>
      or(tx('c·[owns coat]/q_coat + (1−c)·[owns jacket]/q_jacket', 'c·[äger rock]/q_rock + (1−c)·[äger jacka]/q_jacka'), [
        leaf(tx('Coat: c × [owns coat] / q_coat', 'Rock: c × [äger rock] / q_rock'), (c * v[coatId]) / v.q_coat, { input: ['coat_prob', coatId, 'q_coat'] }),
        leaf(tx('Jacket: (1 − c) × [owns jacket] / q_jacket', 'Jacka: (1 − c) × [äger jacka] / q_jacka'), ((1 - c) * v[jacketId]) / v.q_jacket, {
          input: ['coat_prob', jacketId, 'q_jacket'],
        }),
      ])
    return each((h) => {
      if (isAndersson(h)) return fit('andersson_owns_coat', 'andersson_owns_jacket')
      if (h === 'engstrom_alone') return fit('engstrom_owns_coat', 'engstrom_owns_jacket')
      if (h === 'pettersson_alone') return fit('pettersson_owns_coat', 'pettersson_owns_jacket')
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
        tx('Attacked with a handgun at close range: handgun attacks / attacks on leaders', 'Attackerade med ett handeldvapen på nära håll: attacker med handeldvapen / attacker mot ledare'),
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

  a_untested_gun: (v) => {
    const k = v.untested_licensed_357
    const n = v.licensed_357_stockholm
    const coincidence = leaf(tx('His gun happens to be among the k untested of N: k/N', 'Hans vapen råkar vara bland de k oprovskjutna av N: k/N'), k / n, {
      input: ['untested_licensed_357', 'licensed_357_stockholm'],
    })
    return each((h) => {
      if (isAndersson(h)) return leaf(tx('If guilty, his gun avoids the test and vanishes', 'Om skyldig undgår hans vapen provet och försvinner'), 1)
      if (h === 'other_local_owner')
        return and(tx('Coincidence × their own gun escaped the test', 'Slump × deras eget vapen undgick provet'), [
          coincidence,
          or(tx('Their gun escaped the test', 'Deras vapen undgick provet'), [
            leaf(tx('Among the other untested: (k−1)/N', 'Bland de andra oprovskjutna: (k−1)/N'), Math.max(k - 1, 0) / n, {
              input: ['untested_licensed_357', 'licensed_357_stockholm'],
            }),
            and(tx('Handed in by the killer, then wrongly cleared', 'Inlämnat av gärningsmannen, sedan felaktigt avskrivet'), [
              leaf(tx('The killer hands in the gun he used', 'Gärningsmannen lämnar in vapnet han använde'), v.killer_hands_in_gun, { input: 'killer_hands_in_gun' }),
              leaf(tx('Tested but wrongly cleared', 'Provskjutet men felaktigt avskrivet'), v.test_clearance_error, { input: 'test_clearance_error' }),
            ]),
          ]),
        ])
      return coincidence
    })
  },

  a_range_quit: (v) =>
    each((h) =>
      isAndersson(h) ? leaf(tx('If guilty: expected', 'Om skyldig: väntat'), 1) : leaf(tx('Timing by coincidence', 'Tidpunkten är en slump'), v.range_quit_timing, { input: 'range_quit_timing' }),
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

  // He lied = the contradiction is real × it means a lie. If guilty, his account is false; if not, either he lied anyway or it was no lie.
  a_false_alibi: (v) => {
    const lied = v.alibi_contradiction_real * v.alibi_contradiction_is_lie
    const ids = ['alibi_contradiction_real', 'alibi_contradiction_is_lie']
    return each((h) =>
      isAndersson(h)
        ? leaf(tx('If guilty: his account is false', 'Om skyldig: hans berättelse är falsk'), 1)
        : or(tx('If not guilty', 'Om inte skyldig'), [
            and(tx('He lied, though innocent', 'Han ljög, fast oskyldig'), [
              leaf(tx('The contradiction is real', 'Motsägelsen är verklig'), v.alibi_contradiction_real, { input: 'alibi_contradiction_real' }),
              leaf(tx('It means a lie, not a memory error', 'Den betyder en lögn, inte ett minnesfel'), v.alibi_contradiction_is_lie, { input: 'alibi_contradiction_is_lie' }),
              leaf(tx('An innocent male lies about that night', 'En oskyldig ljuger om den natten'), v.innocent_lies_about_night, { input: 'innocent_lies_about_night' }),
            ]),
            leaf(tx('It was no lie after all', 'Det var ingen lögn trots allt'), 1 - lied, { input: ids }),
          ]),
    )
  },
}

/** Set-A items with no formula of their own, and where they are counted instead. */
const COUNTED_IN: Record<string, string> = {
  pool: 'prior',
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
  no_alibi: ['share_living_alone'],
  age: ['age_witness_mean_error', 'age_witness_disagreement_sd', 'andersson_looked_age_photo', 'engstrom_age', 'pettersson_age'],
  height: [
    'height_witness_cm',
    'height_range_min',
    'height_range_max',
    'height_mean_cm',
    'height_sd_cm',
    'height_witness_error_cm',
    'andersson_height_cm',
    'engstrom_height_cm',
    'pettersson_height_cm',
  ],
  clothing: ['coat_prob', 'q_coat', 'q_jacket', 'andersson_owns_coat', 'andersson_owns_jacket', 'engstrom_owns_coat', 'engstrom_owns_jacket', 'pettersson_owns_coat', 'pettersson_owns_jacket'],
  weapon_type: [...ILLEGAL_INPUTS, 'men_stockholm', 'borrowed_357_chance', 'leader_attacks_handgun', 'leader_attacks', 'licensed_handguns_sweden', 'sweden_population'],
  a_untested_gun: ['killer_hands_in_gun'],
  a_range_quit: ['range_quit_timing'],
  a_suicide: ['suicide_if_guilty', 'suicide_if_innocent', 'suicide_at_door_if_guilty', 'suicide_at_door_if_innocent'],
  a_false_alibi: ['alibi_contradiction_real', 'alibi_contradiction_is_lie', 'innocent_lies_about_night'],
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
    density: e.id === 'height' ? (v: Values) => Number.isFinite(v.height_witness_error_cm) && v.height_witness_error_cm > 0 : undefined,
    breakdown: e.set === 'A' ? BREAKDOWNS[e.id] : undefined,
  }
})

export const handoverModel: Model = {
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
    {
      id: 'pessimistic',
      name: tx('Pessimistic', 'Pessimistiskt'),
      note: tx(
        'More illegal .357s (illegal-guns handover: .357s illegal 7 times as often; illegal guns 53% of those used in killings). From evidence.json: likelier that a gun was wrongly cleared or borrowed, less likely a coat, and Andersson owns no jacket. Handover §6: likelier that an innocent male quits the range at that time.',
        'Fler illegala .357:or (överlämningen om illegala vapen: .357:or illegala 7 gånger så ofta; illegala vapen 53 % av dem vid dödligt våld). Från evidence.json: troligare att ett vapen avskrevs felaktigt eller lånades, mindre troligt en rock, och Andersson äger ingen jacka. Överlämningen §6: troligare att en oskyldig man slutar på skjutbanan just då.',
      ),
      values: {
        ...Object.fromEntries(Object.entries(withoutIllegal(data.presets.pessimistic)).map(([k, x]) => [k, typeof x === 'boolean' ? Number(x) : x])),
        range_quit_timing: 0.05,
      },
    },
  ],
  prior,
  facts: FACTS,
  derive,
  start: (hypId, v) => startChain(hypId, v, items),
  tree: TREE,
  treeFor,
  itemCalc: (itemId, who, v) => {
    if (itemId === 'age' && (who === 'andersson' || who === 'engstrom' || who === 'pettersson')) return ageCalc(v, who)
    if (itemId === 'weapon_type' && who === 'other_plot') return plotGunCalc()
    if (itemId === 'a_false_alibi' && who === 'andersson') return falseAlibiCalc(v)
    return undefined
  },
  treeTitles: TREE_TITLES,
  likelihoodTitles: LIKELIHOOD_TITLES,
  items,
}

/**
 * The false alibi as boxes: the probability he lied (the contradiction is real × it means a lie),
 * then how likely this evidence is if he was not the killer: he lied anyway, or it was no lie.
 */
function falseAlibiCalc(v: Values): ItemCalc {
  const lied = v.alibi_contradiction_real * v.alibi_contradiction_is_lie
  const ifNot = lied * v.innocent_lies_about_night + (1 - lied)
  const pct = (x: number, sv: boolean) => `${String(Math.round(x * 1000) / 10).replace('.', sv ? ',' : '.')}${sv ? ' %' : '%'}`
  const liedTree: CalcTree<Text> = {
    id: 'alibi_lied',
    title: tx('Probability he lied about that night', 'Sannolikhet att han ljög om den natten'),
    steps: [
      { op: 'start', title: tx('The contradiction is real', 'Motsägelsen är verklig'), value: { input: 'alibi_contradiction_real' }, unit: 'probability' },
      { op: 'times', title: tx('It means a lie, not a memory error', 'Den betyder en lögn, inte ett minnesfel'), by: { input: 'alibi_contradiction_is_lie' } },
    ],
  }
  return {
    parts: [liedTree],
    chain: {
      steps: [
        { op: 'start', title: liedTree.title, value: { ref: 'alibi_lied' }, unit: 'probability' },
        {
          op: 'times',
          title: tx('If he was not the killer: he lied anyway', 'Om han inte var gärningsmannen: han ljög ändå'),
          line: tx('An innocent male lies to police about where he was that night.', 'En oskyldig ljuger för polisen om var han var den natten.'),
          by: { input: 'innocent_lies_about_night' },
        },
        {
          op: 'plus',
          title: tx('Or it was no lie after all', 'Eller så var det ingen lögn trots allt'),
          line: tx(
            `1 − the probability he lied. Together, if he was not the killer: ${pct(ifNot, false)}.`,
            `1 − sannolikheten att han ljög. Tillsammans, om han inte var gärningsmannen: ${pct(ifNot, true)}.`,
          ),
          by: { ref: 'alibi_lied', oneMinus: true },
        },
      ],
    },
  }
}

/** All leaves for one suspect, e.g. Andersson alone + Andersson hired. */
export const leavesOf = (suspect: string) => hypotheses.filter((h) => h.suspect === suspect).map((h) => h.id)
