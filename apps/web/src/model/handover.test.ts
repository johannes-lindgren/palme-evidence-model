import { describe, expect, it } from 'vitest'
import { modelResults, valuesOf } from './bayes'
import { numbersOf } from './numbers.test-helpers'
import { handoverModel as m, leavesOf } from './handover'
import { likelihoodId, priorId } from './ast'
import { flattenTree, isCounted, PRIOR_STEPS } from './types'
import { evidenceFor } from './about'
import { evidenceNamed, evidenceUse, PRIOR } from './evidenceUse'
import data from '../../../../docs/evidence.json'
import { ageCalc } from './age'
import { ageLikelihood, heightFit, heightLikelihood, heightWitnessesCombined, menHeightFitAverage, witnessesCombined, witnessesFit } from './oracle.test-helpers'
import { evaluateChain, evaluateTrees, inputsUsed, offKey, refsFrom, must } from '@repo/calc'
import { normalPdf } from '@repo/math'
import { heightCalc } from './height'
import { plotGunCalc } from './counts'

const v = valuesOf(m)
/** An item's likelihood for every case, from the model's calculations. */
const lik = (item: string, vals: Record<string, number> = v) => Object.fromEntries(m.hypotheses.map((h) => [h.id, must(modelResults(m, vals)[likelihoodId(item, h.id)])]))
const prior = (vals: Record<string, number> = v) => numbersOf(m, vals).prior
const sum = (p: Record<string, number>) => Object.values(p).reduce((a, b) => a + b, 0)

describe('handover model', () => {
  it('reads all 42 items, 7 hypotheses and every parameter from evidence.json', () => {
    expect(m.items).toHaveLength(42)
    expect(m.hypotheses).toHaveLength(7)
    expect(m.inputs.map((i) => i.id)).toContain('height_witness_mean_error')
  })

  const facts = (vals: Record<string, number>) =>
    evaluateTrees(
      m.facts!.flatMap((s) => s.trees),
      vals,
    )
  // A case's starting probability: the model's own calculation of it, which is what its box draws.
  const start = (h: string, vals: Record<string, number>) => modelResults(m, vals)[priorId(h)]

  it('each suspect’s start (the count above, then "one of them") ends at his prior', () => {
    for (const vals of [v, { ...v, leader_attacks_plots: 0 }])
      for (const h of m.hypotheses.map((x) => x.id)) expect(must(start(h, vals))).toBeCloseTo(prior(vals)[h], 12)
  })

  it('counts people: 100,000 within reach, 50,000 men; 750 men out near the scene, alone', () => {
    const r = facts(v)
    expect(r.people.steps.map((s) => Math.round(must(s)))).toEqual([100000, 50000])
    expect(must(r.street)).toBeCloseTo(5000 * 0.5 * 0.3, 9)
    // The people first, then the suspect is the one among them.
    expect(must(start('pettersson_alone', v).steps[0].operand!)).toBeCloseTo(50000, 9)
    expect(must(start('engstrom_alone', v).steps[0].operand!)).toBeCloseTo(750, 9)
    expect(m.trees.find((t) => t.id === priorId('pettersson_alone'))!.steps[1].lines!.map((l) => l.link)).toEqual(['p_presence'])
  })

  it('the shared gun calculation is the probability a given male in Stockholm had an illegal .357', () => {
    const r = facts(v).illegal_357_per_man
    expect(must(r)).toBeCloseTo(must(refsFrom(facts(v))('illegal_357s')) / v.men_stockholm, 12)
    expect(r.unit).toBe('probability')
  })

  it('"Acted alone" uses the plot tree', () => {
    expect(start('pettersson_alone', v).steps[2].ref?.oneMinus).toBe(true)
  })

  it('every suspect’s tree lists the starting steps first and every item once, in the order they are computed', () => {
    const computed = m.counted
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
      expect(flattenTree(last.members)).toEqual(['a_untested_gun', 'a_gun_unfound', 'a_ammo', 'a_board_absence', 'a_suicide'])
    }
    // Engström and Pettersson have no counted evidence of their own yet, so Andersson's tab has no such node.
    expect(m.treeFor!('andersson_alone').slice(1)).toEqual(m.tree!.slice(1))
  })

  it('suicide counts ×1 until all four probabilities are set, then guilty / not guilty', () => {
    const unset = lik('a_suicide', { ...v, suicide_if_guilty: NaN, suicide_if_innocent: NaN })
    expect(unset.andersson_alone).toBe(1)
    expect(unset.engstrom_alone).toBe(1)
    const set = lik('a_suicide', { ...v, suicide_if_guilty: 0.3, suicide_if_innocent: 0.1, suicide_at_door_if_guilty: 0.06, suicide_at_door_if_innocent: 0.04 })
    expect(set.andersson_alone / set.engstrom_alone).toBeCloseTo(4.5, 12)
  })

  describe('whether a piece of evidence is counted comes from the calculations', () => {
    const use = evidenceUse(m)
    const item = (id: string) => m.items.find((i) => i.id === id)!

    it('evidence.json does not say it: no set, no status', () => {
      for (const e of data.evidence) expect(Object.keys(e).filter((k) => k === 'set' || k === 'status' || k === 'counted')).toEqual([])
    })

    it('every item says what the calculations say, and nothing else', () => {
      for (const i of m.items) {
        expect(!!i.counted, i.id).toBe(use[i.id]?.factor ?? false)
        expect(i.countedIn ?? [], i.id).toEqual(use[i.id]?.within ?? [])
      }
      // The factors are the pieces Bayes' rule multiplies in, in that order.
      expect(m.items.filter((i) => i.counted).map((i) => i.id)).toEqual(m.counted)
    })

    it('every piece a calculation names is in the list of evidence', () => {
      const known = new Set(m.items.map((i) => i.id))
      expect([...evidenceNamed(m.trees)].filter((id) => !known.has(id))).toEqual([])
    })

    it('a factor of its own is switched off by its own switch; a piece counted inside another number has none', () => {
      const p = (vals: Record<string, number>) => numbersOf(m, vals).posterior
      // Values at which every factor says something for someone (a clothing factor of 1 for all would switch to itself).
      const base = { ...v, borrowed_357_chance: 0.01, pettersson_height_cm: 178 }
      for (const i of m.items) {
        const moved = Object.entries(p({ ...base, [offKey(i.id)]: 1 })).some(([h, x]) => x !== p(base)[h])
        expect(moved, i.id).toBe(!!i.counted)
      }
    })

    it('today: the pools and the plot share are counted in the starting probabilities, having no gun in the weapon type', () => {
      const within = Object.fromEntries(m.items.filter((i) => i.countedIn!.length > 0).map((i) => [i.id, i.countedIn]))
      expect(within).toEqual({
        // The pool is also in the weapon type: the licensed handguns within reach are per man in it.
        pool: [PRIOR, 'weapon_type'],
        plot_base_rate: [PRIOR],
        a_lived_nearby: [PRIOR],
        e_presence: [PRIOR],
        p_presence: [PRIOR],
        e_gun: ['weapon_type'],
        p_gun: ['weapon_type'],
      })
      // Quitting the range was counted until the police papers contradicted it: now only listed, with no number.
      expect(isCounted(item('a_range_quit'))).toBe(false)
      expect(item('a_range_quit').inputs).toEqual([])
    })

    it('the numbers listed with a piece are read where it is counted; a piece that is not counted lists none', () => {
      const results = modelResults(m, v)
      for (const i of m.items) {
        // Where it is counted: its own likelihoods, and the calculations that carry it inside their number.
        const at = [...(i.counted ? m.hypotheses.map((h) => likelihoodId(i.id, h.id)) : []), ...(use[i.id]?.at ?? [])]
        const read = new Set<string>()
        for (const id of at) inputsUsed(results[id], read)
        expect(i.inputs.filter((x) => !read.has(x)), i.id).toEqual([])
      }
    })

    it('a suspect’s list holds everything about him or about everyone, and every factor in his tree', () => {
      for (const s of ['andersson', 'engstrom', 'pettersson']) {
        const ids = evidenceFor(m, `${s}_alone`).map((i) => i.id)
        const tree = flattenTree(m.treeFor!(`${s}_alone`)).filter((id) => id !== PRIOR_STEPS)
        expect(tree.filter((id) => !ids.includes(id)), s).toEqual([])
        for (const i of m.items) if (i.appliesTo === 'shared' || i.appliesTo.includes(s)) expect(ids, s).toContain(i.id)
      }
      // A plot with Andersson's gun is part of his case, so what is about that plot is in his list; not in the others'.
      expect(evidenceFor(m, 'andersson_alone').map((i) => i.id)).toContain('x_no_group_known')
      expect(evidenceFor(m, 'engstrom_alone').map((i) => i.id)).not.toContain('x_no_group_known')
      // Evidence about another suspect that is not counted is not in his list.
      expect(evidenceFor(m, 'engstrom_alone').map((i) => i.id)).not.toContain('a_glasses')
    })
  })

  it('every parameter an item uses exists', () => {
    const ids = new Set(m.inputs.map((i) => i.id))
    for (const i of m.items) for (const id of i.inputs) expect(ids.has(id)).toBe(true)
  })

  it('priors sum to 1, and the pool (not filtered by age) is 50,000 men; Andersson is one of those with a handgun', () => {
    expect(sum(prior())).toBeCloseTo(1, 12)
    const gun = must(modelResults(m, v).handgun_per_man)
    expect(gun).toBeCloseTo(0.0197, 4)
    expect(1 / prior({ ...v, leader_attacks_plots: 0 }).andersson_alone).toBeCloseTo(50000 * gun, 6)
  })

  it('a lone killer had a gun: he is picked among the men with one, and the lone cases still add up to 1 − P(plot)', () => {
    const r = modelResults(m, v)
    const p = prior()
    const plotShare = v.leader_attacks_plots / v.leader_attacks
    const lone = ['andersson_alone', 'pettersson_alone', 'engstrom_alone', 'other_local_owner', 'illegal_357_holder', 'someone_else_lone']
    const anderssonInPlot = plotShare * must(r.plot_andersson_gun)
    expect(lone.reduce((s, h) => s + p[h], 0) - anderssonInPlot).toBeCloseTo(1 - plotShare, 12)
    // Every case is charged a handgun at close range, the lone killers as the plots.
    const closeRange = v.leader_attacks_handgun / v.leader_attacks
    const t = lik('weapon_type')
    for (const h of ['andersson_alone', 'other_local_owner', 'illegal_357_holder']) expect(t[h]).toBeCloseTo(closeRange, 12)
    // A man with no gun known: the share of the men with a handgun who had a .357 his way.
    const gun = must(r.handgun_per_man)
    expect(t.pettersson_alone).toBeCloseTo((must(r.unlicensed_357_per_man) / gun) * closeRange, 12)
    expect(t.someone_else_lone).toBeCloseTo((must(r.borrowed_357_per_man) / gun) * closeRange, 12)
    // .357s are the same share of the men's handguns as of Stockholm's licensed handguns.
    const own357 = (v.licensed_357_stockholm * v.local_share_of_county) / 50000 + must(r.unlicensed_357_per_man)
    expect(own357 / gun).toBeCloseTo(v.licensed_357_stockholm / must(r.stockholm_handguns), 12)
  })

  it('the age tree works out the same likelihood as the model, with no number handed to it', () => {
    for (const s of ['andersson', 'engstrom', 'pettersson'] as const) {
      for (const x of [v, { ...v, age_witness_mean_error: 9, age_witness_disagreement_sd: 20 }]) {
        const own = ageCalc(s)
        const parts = evaluateTrees(own.parts, x)
        expect(must(evaluateChain(own.chain, x, refsFrom(parts)))).toBeCloseTo(ageLikelihood(x, s), 10)
        expect(must(parts.witness_centre)).toBeCloseTo(witnessesCombined(x).centre, 10)
        expect(must(parts.witness_sd)).toBeCloseTo(witnessesCombined(x).sd, 10)
      }
    }
  })

  it('age is counted once, in the Age evidence: the witnesses’ curve at his age, relative to a given male (1)', () => {
    expect(facts(v).people.steps.some((s) => s.inputs.includes('share_men_age_30_44'))).toBe(false)
    const age = lik('age')
    expect(age.someone_else_lone).toBe(1)
    // Closer to the witnesses' mean fits better: Pettersson (38) and Andersson (looked about 38) beat Engström (52).
    expect(age.pettersson_alone).toBeGreaterThan(age.engstrom_alone)
    expect(age.andersson_alone).toBeGreaterThan(age.engstrom_alone)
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
    const r = numbersOf(m, v)
    expect(sum(r.posterior)).toBeCloseTo(1, 12)
    expect(numbersOf(m, { ...v, leader_attacks_plots: 0 }).branches.plot).toBe(0)
  })

  it('clothing: where we do not know what he wore (w = q_coat, Andersson), the suspect scores exactly 1', () => {
    const t = lik('clothing')
    expect(t.andersson_alone).toBeCloseTo(1, 9)
    // Engström wore a coat (w = 0.95), Pettersson probably a jacket (w = 0.4): (w·k + 1−w) / (q·k + 1−q), with k = 4.
    expect(t.engstrom_alone).toBeCloseTo((0.95 * 4 + 0.05) / (0.8 * 4 + 0.2), 9)
    expect(t.pettersson_alone).toBeCloseTo((0.4 * 4 + 0.6) / (0.8 * 4 + 0.2), 9)
  })

  it('clothing (c = 0.8 from the witnesses alone, q_coat 0.8): a coat gives k/(q·k + 1−q) ≈ 1.18, a jacket 1/(q·k + 1−q) ≈ 0.29', () => {
    const k = 0.8 / 0.2
    const t = lik('clothing', { ...v, engstrom_wore_coat: 1, pettersson_wore_coat: 0 })
    expect(t.engstrom_alone).toBeCloseTo(k / (0.8 * k + 0.2), 9)
    expect(t.engstrom_alone).toBeCloseTo(1.18, 2)
    expect(t.pettersson_alone).toBeCloseTo(1 / (0.8 * k + 0.2), 9)
    expect(t.pettersson_alone).toBeCloseTo(0.29, 2)
  })

  it('height, like age: Andersson (185) ≈ 1.04, Engström (182) ≈ 1.33, Pettersson (not known) exactly 1, a given male 1', () => {
    const t = lik('height')
    expect(t.andersson_alone).toBeCloseTo(1.04, 2)
    expect(t.engstrom_alone).toBeCloseTo(1.33, 2)
    expect(t.pettersson_alone).toBe(1)
    expect(t.someone_else_lone).toBe(1)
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
        const own = heightCalc(s)
        const parts = evaluateTrees(own.parts, x)
        expect(must(evaluateChain(own.chain, x, refsFrom(parts)))).toBeCloseTo(heightLikelihood(x, s), 10)
      }
    }
  })

  it('Andersson comes out on top, and more innocent owners holding out lower him', () => {
    const a = (vals: Record<string, number>) => leavesOf('andersson').reduce((s, h) => s + numbersOf(m, vals).posterior[h], 0)
    const best = a(v)
    expect(best).toBeGreaterThan(0.98)
    expect(a({ ...v, innocent_holdouts: 19 })).toBeLessThan(best)
  })

  it('the gun in plain counts is the model’s own maths: Andersson against an illegal .357, from the weapon type and the untested gun', () => {
    const facts = evaluateTrees(m.facts!.flatMap((s) => s.trees), v)
    const share = (items: string[]) => {
      // No plots: Andersson's start is then his lone one only.
      const p = numbersOf(m, { ...v, leader_attacks_plots: 0 }, new Set(['no_alibi', ...items])).posterior
      return p.andersson_alone / (p.andersson_alone + p.illegal_357_holder)
    }
    expect(must(facts.competing_guns)).toBeCloseTo(1, 1)
    // The untested gun switched off: every gun counts the same.
    const off = evaluateTrees(m.facts!.flatMap((s) => s.trees), { ...v, [offKey('a_untested_gun')]: 1 })
    expect(must(off.gun_with_holdout)).toBeCloseTo(share(['weapon_type']), 12)
    expect(must(facts.gun_with_holdout)).toBeCloseTo(share(['weapon_type', 'a_untested_gun']), 12)
    expect(must(facts.gun_with_holdout)).toBeGreaterThan(0.99)
  })

  it('untested gun: q = (x + 1) / (n + 2) from 0 of 482 other owners, so ×484 for Andersson', () => {
    expect(v.innocent_holdouts).toBe(0)
    expect(v.innocent_holdouts_total).toBe(482)
    expect(must(modelResults(m, v).holdout_q)).toBeCloseTo(1 / 484, 12)
    const t = lik('a_untested_gun')
    expect(t.andersson_alone).toBe(1)
    expect(t.engstrom_alone).toBeCloseTo(1 / 484, 12)
    expect(numbersOf(m, v).items.find((i) => i.id === 'a_untested_gun')!.lr.andersson_alone).toBeCloseTo(484, 9)
  })
})

describe('the model, more', () => {
  it('a tested gun counts only if the killer handed it in: at 0, other licensed owners are ruled out (with one untested gun)', () => {
    expect(v.killer_hands_in_gun).toBe(0.01)
    const none = { ...v, killer_hands_in_gun: 0 }
    expect(numbersOf(m, none).posterior.other_local_owner).toBe(0)
    expect(numbersOf(m, { ...v, killer_hands_in_gun: 1 }).posterior.other_local_owner).toBeGreaterThan(0)
  })

  it('illegal .357s in Stockholm = illegal guns × handgun share ÷ licensed handguns × licensed .357s in Stockholm', () => {
    const expected = ((v.illegal_guns_sweden * v.illegal_handgun_share) / v.licensed_handguns_sweden) * v.licensed_357_stockholm
    expect(must(refsFrom(modelResults(m, v))('illegal_357s'))).toBeCloseTo(expected, 10)
    expect(m.inputs.some((i) => i.id === 'illegal_357_stockholm')).toBe(false)
  })

  it('an illegal .357 is only illegal .357s per male, for the unknown holder as for Engström and Pettersson', () => {
    const r = modelResults(m, v)
    const perMan = must(refsFrom(r)('illegal_357s')) / v.men_stockholm
    // He had a gun, so he is picked among the men with one.
    expect(prior().illegal_357_holder).toBeCloseTo((perMan / must(r.handgun_per_man)) * (1 - v.leader_attacks_plots / v.leader_attacks), 15)
  })
  it('the unknown assassin’s gun: the drawn calculation gives the model’s number (handgun attacks × .357s among handguns)', () => {
    const own = plotGunCalc()
    const shared = evaluateTrees(
      m.facts!.flatMap((s) => s.trees),
      v,
    )
    const drawn = must(evaluateChain(own.chain, v, refsFrom({ ...shared, ...evaluateTrees(own.parts, v) })))
    expect(drawn).toBeCloseTo(lik('weapon_type').other_plot, 12)
    expect(drawn).toBeLessThan(1)
  })
})
