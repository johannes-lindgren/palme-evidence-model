import { describe, expect, it } from 'vitest'
import { branchTotals, evaluate, valuesOf } from './bayes'
import { handoverModel as m, leavesOf } from './handover'
import { valueOf } from './terms'
import { flattenTree, PRIOR_STEPS } from './types'
import { workedExample } from './workedExample'
import { holdoutFactor, holdoutShare } from './holdout'
import { ageCalc, ageLikelihood, witnessesCombined, witnessesFit } from './age'
import { evaluateChain, evaluateTrees, offKey, refsFrom } from '@repo/calc'
import { normalPdf } from '@repo/math'
import { heightCalc, heightFit, heightLikelihood, heightWitnessesCombined, menHeightFitAverage } from './height'

/** Inputs plus the values calculated from them (illegal .357s), as evaluate uses them. */
const v = m.derive!(valuesOf(m))
const sum = (p: Record<string, number>) => Object.values(p).reduce((a, b) => a + b, 0)

describe('handover model', () => {
  it('reads all 41 items, 8 hypotheses and every parameter from evidence.json', () => {
    expect(m.items).toHaveLength(41)
    expect(m.hypotheses).toHaveLength(8)
    expect(m.inputs.map((i) => i.id)).toContain('height_witness_mean_error')
  })

  const facts = (vals: Record<string, number>) =>
    evaluateTrees(
      m.facts!.flatMap((s) => s.trees),
      vals,
    )
  const start = (h: string, vals: Record<string, number>) => evaluateChain(m.start!(h, vals)!, vals, refsFrom(facts(vals)))

  it('each suspect’s start (the count above, then "one of them") ends at his prior', () => {
    for (const vals of [v, { ...v, leader_attacks_plots: 0 }])
      for (const h of ['andersson_alone', 'pettersson_alone', 'engstrom_alone', 'other_plot', 'andersson_hired']) expect(start(h, vals).value).toBeCloseTo(valueOf(m.prior(vals)[h]), 12)
  })

  it('counts people: 100,000 within reach, 50,000 men, 14,000 with no alibi; 750 men out near the scene, alone', () => {
    const r = facts(v)
    expect(r.people.steps.map((s) => Math.round(s.value))).toEqual([100000, 50000, 14000])
    expect(r.street.value).toBeCloseTo(5000 * 0.5 * 0.3, 9)
    // The people first, then the suspect is the one among them.
    expect(start('andersson_alone', v).steps[0].operand).toBeCloseTo(14000, 9)
    expect(start('engstrom_alone', v).steps[0].operand).toBeCloseTo(750, 9)
    expect(m.start!('andersson_alone', v)!.steps[1].lines!.map((l) => l.link)).toEqual(['a_lived_nearby', 'no_alibi'])
  })

  it('the shared gun calculation is the probability a given male in Stockholm had an illegal .357', () => {
    const r = facts(v).illegal_357_per_man
    expect(r.value).toBeCloseTo(v.illegal_357_stockholm / v.men_stockholm, 12)
    expect(r.unit).toBe('probability')
  })

  it('"Acted alone" is a step only while the probability of a plot is above 0, and uses the plot tree', () => {
    expect(m.start!('andersson_alone', { ...v, leader_attacks_plots: 0 })!.steps).toHaveLength(2)
    expect(start('andersson_alone', v).steps[2].ref?.oneMinus).toBe(true)
  })

  it('every suspect’s tree lists the starting steps first and every item once, in the order they are computed', () => {
    const computed = m.items.filter((i) => i.set === 'A' && i.breakdown).map((i) => i.id)
    for (const h of ['andersson_alone', 'engstrom_alone', 'pettersson_alone']) {
      const order = flattenTree(m.treeFor!(h))
      expect(order[0]).toBe(PRIOR_STEPS)
      expect(new Set(order).size).toBe(order.length)
      const listed = order.filter((id) => id !== PRIOR_STEPS)
      expect(listed).toEqual(computed.filter((id) => listed.includes(id)))
      for (const id of listed) expect(computed).toContain(id)
    }
  })

  it('the other suspects’ evidence sits in one node, with a node per suspect who has evidence of his own', () => {
    for (const h of ['engstrom_alone', 'pettersson_alone']) {
      const last = m.treeFor!(h).at(-1)!
      if (typeof last === 'string') throw new Error('expected a node')
      expect(last.id).toBe('other_suspects')
      expect(last.members.map((x) => (typeof x === 'string' ? x : x.id))).toEqual(['about_andersson'])
      expect(flattenTree(last.members)).toEqual(['a_untested_gun', 'a_ammo', 'a_board_absence', 'a_suicide'])
    }
    // Engström and Pettersson have no counted evidence of their own yet, so Andersson's tab has no such node.
    expect(m.treeFor!('andersson_alone')).toEqual(m.tree)
  })

  it('suicide counts ×1 until all four probabilities are set, then guilty / not guilty', () => {
    const item = m.items.find((i) => i.id === 'a_suicide')!
    const unset = item.breakdown!({ ...v, suicide_if_guilty: NaN, suicide_if_innocent: NaN })
    expect(valueOf(unset.andersson_alone)).toBe(1)
    expect(valueOf(unset.engstrom_alone)).toBe(1)
    const set = item.breakdown!({ ...v, suicide_if_guilty: 0.3, suicide_if_innocent: 0.1, suicide_at_door_if_guilty: 0.06, suicide_at_door_if_innocent: 0.04 })
    expect(valueOf(set.andersson_alone) / valueOf(set.engstrom_alone)).toBeCloseTo(4.5, 12)
  })

  it('every set-A item either multiplies or says where it is counted', () => {
    for (const i of m.items.filter((x) => x.set === 'A')) expect(!!i.breakdown !== !!i.countedIn).toBe(true)
  })

  it('every parameter an item uses exists', () => {
    const ids = new Set(m.inputs.map((i) => i.id))
    for (const i of m.items) for (const id of i.inputs) expect(ids.has(id)).toBe(true)
  })

  it('priors sum to 1, and the pool (not filtered by age) is about 14,000', () => {
    const prior = m.prior(v)
    expect(sum(Object.fromEntries(Object.entries(prior).map(([k, t]) => [k, valueOf(t)])))).toBeCloseTo(1, 12)
    expect(1 / valueOf(m.prior({ ...v, leader_attacks_plots: 0 }).andersson_alone)).toBeCloseTo(14000, 6)
  })

  it('the age tree works out the same likelihood as the model, with no number handed to it', () => {
    for (const s of ['andersson', 'engstrom', 'pettersson'] as const) {
      for (const x of [v, { ...v, age_witness_mean_error: 9, age_witness_disagreement_sd: 20 }]) {
        const own = ageCalc(x, s)
        const parts = evaluateTrees(own.parts, x)
        expect(evaluateChain(own.chain, x, refsFrom(parts)).value).toBeCloseTo(ageLikelihood(x, s), 10)
        expect(parts.witness_centre.value).toBeCloseTo(witnessesCombined(x).centre, 10)
        expect(parts.witness_sd.value).toBeCloseTo(witnessesCombined(x).sd, 10)
      }
    }
  })

  it('age is counted once, in the Age evidence: the witnesses’ curve at his age, relative to a given male (1)', () => {
    expect(facts(v).people.steps.some((s) => s.inputs.includes('share_men_age_30_44'))).toBe(false)
    const age = m.items.find((i) => i.id === 'age')!.breakdown!(v)
    expect(valueOf(age.someone_else_lone)).toBe(1)
    // Closer to the witnesses' mean fits better: Pettersson (38) and Andersson (looked about 38) beat Engström (52).
    expect(valueOf(age.pettersson_alone)).toBeGreaterThan(valueOf(age.engstrom_alone))
    expect(valueOf(age.andersson_alone)).toBeGreaterThan(valueOf(age.engstrom_alone))
    // Same mean and SD, at his age: the ratio of two curve heights.
    // Wider witness error flattens the curves: Engström (52) gets less unlikely.
    const wide = { ...v, age_witness_mean_error: v.age_witness_mean_error * 2 }
    expect(ageLikelihood(wide, 'engstrom')).toBeGreaterThan(ageLikelihood(v, 'engstrom'))
    // The witnesses' curves peak between 35 and 41, where the combined curve is centred.
    expect(witnessesCombined(v).centre).toBeCloseTo(39.3, 1)
    const peak = Array.from({ length: 401 }, (_, i) => 20 + i / 10).reduce((best, x) => (witnessesFit(x, v) > witnessesFit(best, v) ? x : best), 20)
    expect(peak).toBeGreaterThan(35)
    expect(peak).toBeLessThan(41)
  })

  it('posterior sums to 1; plot is 0 while P(plot) = 0', () => {
    const r = evaluate(m, v)
    expect(sum(r.posterior)).toBeCloseTo(1, 12)
    expect(branchTotals(m, evaluate(m, { ...v, leader_attacks_plots: 0 }).posterior).plot).toBe(0)
  })

  it('clothing: where we do not know what he wore (w = q_coat, Andersson), the suspect scores exactly 1', () => {
    const t = m.items.find((i) => i.id === 'clothing')!.breakdown!(v)
    for (const h of ['andersson_alone', 'andersson_hired']) expect(valueOf(t[h])).toBeCloseTo(1, 9)
    // Engström wore a coat (w = 0.95), Pettersson probably a jacket (w = 0.4): (w·k + 1−w) / (q·k + 1−q), with k = 4.
    expect(valueOf(t.engstrom_alone)).toBeCloseTo((0.95 * 4 + 0.05) / (0.8 * 4 + 0.2), 9)
    expect(valueOf(t.pettersson_alone)).toBeCloseTo((0.4 * 4 + 0.6) / (0.8 * 4 + 0.2), 9)
  })

  it('clothing (c = 0.8 from the witnesses alone, q_coat 0.8): a coat gives k/(q·k + 1−q) ≈ 1.18, a jacket 1/(q·k + 1−q) ≈ 0.29', () => {
    const k = 0.8 / 0.2
    const t = m.items.find((i) => i.id === 'clothing')!.breakdown!({ ...v, engstrom_wore_coat: 1, pettersson_wore_coat: 0 })
    expect(valueOf(t.engstrom_alone)).toBeCloseTo(k / (0.8 * k + 0.2), 9)
    expect(valueOf(t.engstrom_alone)).toBeCloseTo(1.18, 2)
    expect(valueOf(t.pettersson_alone)).toBeCloseTo(1 / (0.8 * k + 0.2), 9)
    expect(valueOf(t.pettersson_alone)).toBeCloseTo(0.29, 2)
  })

  it('height, like age: Andersson (185) ≈ 1.04, Engström (182) ≈ 1.33, Pettersson (not known) exactly 1, a given male 1', () => {
    const t = m.items.find((i) => i.id === 'height')!.breakdown!(v)
    expect(valueOf(t.andersson_alone)).toBeCloseTo(1.04, 2)
    expect(valueOf(t.andersson_hired)).toBeCloseTo(1.04, 2)
    expect(valueOf(t.engstrom_alone)).toBeCloseTo(1.33, 2)
    expect(valueOf(t.pettersson_alone)).toBe(1)
    expect(valueOf(t.someone_else_lone)).toBe(1)
    expect(heightWitnessesCombined(v).centre).toBeCloseTo(179.83, 2)
    expect(v.height_witness_disagreement_sd).toBeCloseTo(3.7, 2)
  })

  it('height: a given male averages exactly 1 (integrated over men’s heights)', () => {
    for (const x of [v, { ...v, height_witness_mean_error: 3, height_mean_cm: 175, height_sd_cm: 8 }]) {
      let area = 0
      for (let h = 120; h < 240; h += 0.01) area += heightFit(h, x) * normalPdf(h, x.height_mean_cm, x.height_sd_cm) * 0.01
      expect(area).toBeCloseTo(menHeightFitAverage(x), 8)
      let ratio = 0
      for (let h = 120; h < 240; h += 0.01) ratio += (heightFit(h, x) / menHeightFitAverage(x)) * normalPdf(h, x.height_mean_cm, x.height_sd_cm) * 0.01
      expect(ratio).toBeCloseTo(1, 8)
    }
  })

  it('the height tree works out the same likelihood as the model', () => {
    for (const s of ['andersson', 'engstrom'] as const) {
      for (const x of [v, { ...v, height_witness_mean_error: 9, height_witness_disagreement_sd: 20 }]) {
        const own = heightCalc(x, s)!
        const parts = evaluateTrees(own.parts, x)
        expect(evaluateChain(own.chain, x, refsFrom(parts)).value).toBeCloseTo(heightLikelihood(x, s), 10)
      }
    }
    expect(heightCalc(v, 'pettersson')).toBeUndefined()
  })

  it('Andersson comes out on top, and more innocent owners holding out lower him', () => {
    const a = (vals: Record<string, number>) => leavesOf('andersson').reduce((s, h) => s + evaluate(m, vals).posterior[h], 0)
    const best = a(v)
    expect(best).toBeGreaterThan(0.98)
    expect(a({ ...v, innocent_holdouts: 19 })).toBeLessThan(best)
  })

  it('the gun in plain counts is the model’s own maths: Andersson against an illegal .357, from the weapon type and the untested gun', () => {
    const facts = evaluateTrees(m.facts!.flatMap((s) => s.trees), m.derive!(v))
    const share = (items: string[]) => {
      const p = evaluate(m, v, new Set(items)).posterior
      return p.andersson_alone / (p.andersson_alone + p.illegal_357_holder)
    }
    expect(facts.competing_guns.value).toBeCloseTo(1, 1)
    // The untested gun switched off: every gun counts the same.
    const off = evaluateTrees(m.facts!.flatMap((s) => s.trees), { ...m.derive!(v), [offKey('a_untested_gun')]: 1 })
    expect(off.gun_with_holdout.value).toBeCloseTo(share(['weapon_type']), 12)
    expect(facts.gun_with_holdout.value).toBeCloseTo(share(['weapon_type', 'a_untested_gun']), 12)
    expect(facts.gun_with_holdout.value).toBeGreaterThan(0.99)
  })

  it('untested gun: q = (x + 1) / (n + 2) from 0 of 482 other owners, so ×484 for Andersson', () => {
    expect(v.innocent_holdouts).toBe(0)
    expect(v.innocent_holdouts_total).toBe(482)
    expect(holdoutShare(v).mean).toBeCloseTo(1 / 484, 12)
    expect(holdoutFactor(v)).toBeCloseTo(484, 9)
    const t = m.items.find((i) => i.id === 'a_untested_gun')!.breakdown!(v)
    expect(valueOf(t.andersson_alone)).toBe(1)
    expect(valueOf(t.engstrom_alone)).toBeCloseTo(1 / 484, 12)
  })
})

describe('worked example', () => {
  it('has 3 hypotheses and 2 items, and the posterior sums to 1', () => {
    expect(workedExample.hypotheses).toHaveLength(3)
    expect(workedExample.items).toHaveLength(2)
    expect(sum(evaluate(workedExample, v).posterior)).toBeCloseTo(1, 12)
  })

  it('matches a hand calculation', () => {
    // Priors: A = 1/3640, E = 1/2000, rest. Gun: A 1, others q = 1/484. Height: named 1, other ≈ 0.2610.
    const r = evaluate(workedExample, v)
    const pa = 1 / 3640
    const pe = 1 / 2000
    const po = 1 - pa - pe
    const share = 0.26096 // Φ(6/6.5) − Φ(1/6.5)
    const a = pa
    const e = pe / 484
    const o = (po / 484) * share
    expect(r.posterior.andersson_alone).toBeCloseTo(a / (a + e + o), 3)
  })

  it('a tested gun counts only if the killer handed it in: at 0, other licensed owners are ruled out (with one untested gun)', () => {
    expect(v.killer_hands_in_gun).toBe(0.01)
    const none = { ...v, killer_hands_in_gun: 0 }
    expect(evaluate(m, none).posterior.other_local_owner).toBe(0)
    expect(evaluate(m, { ...v, killer_hands_in_gun: 1 }).posterior.other_local_owner).toBeGreaterThan(0)
  })

  it('illegal .357s in Stockholm = illegal guns × handgun share ÷ licensed handguns × licensed .357s in Stockholm', () => {
    const expected = ((v.illegal_guns_sweden * v.illegal_handgun_share) / v.licensed_handguns_sweden) * v.licensed_357_stockholm
    expect(v.illegal_357_stockholm).toBeCloseTo(expected, 10)
    expect(m.inputs.some((i) => i.id === 'illegal_357_stockholm')).toBe(false)
  })

  it('an illegal .357 is only illegal .357s per male, for the unknown holder as for Engström and Pettersson', () => {
    const perMan = v.illegal_357_stockholm / v.men_stockholm
    expect(valueOf(m.prior(v).illegal_357_holder)).toBeCloseTo(perMan * (1 - v.leader_attacks_plots / v.leader_attacks), 15)
  })
  it('the unknown assassin’s gun: the drawn calculation gives the model’s number (handgun attacks × .357s among handguns)', () => {
    const own = m.itemCalc!('weapon_type', 'other_plot', v)!
    const shared = evaluateTrees(
      m.facts!.flatMap((s) => s.trees),
      v,
    )
    const drawn = evaluateChain(own.chain, v, refsFrom({ ...shared, ...evaluateTrees(own.parts, v) })).value
    expect(drawn).toBeCloseTo(valueOf(m.items.find((i) => i.id === 'weapon_type')!.breakdown!(v).other_plot), 12)
    expect(drawn).toBeLessThan(1)
  })
})

describe('folded boxes per suspect', () => {
  it('starts the illegal .357s in the vicinity folded in Andersson’s tree only', async () => {
    const { handoverModel } = await import('./handover')
    const { competingGuns } = await import('./counts')
    expect(handoverModel.foldedFor!('andersson_alone')).toContain(competingGuns.id)
    expect(handoverModel.foldedFor!('andersson_hired')).toContain(competingGuns.id)
    expect(handoverModel.foldedFor!('pettersson_alone')).not.toContain(competingGuns.id)
  })
})

describe('folded boxes per section', () => {
  it('starts the competing guns folded where the gun section’s second card uses them', async () => {
    const { FACTS, competingGuns } = await import('./counts')
    const gun = FACTS.find((s) => s.trees.some((t) => t.id === 'gun_with_holdout'))!
    expect(gun.folded).toEqual([competingGuns.id])
    // Every other section keeps every box open.
    expect(FACTS.filter((s) => s !== gun).every((s) => !s.folded?.length)).toBe(true)
  })
})
