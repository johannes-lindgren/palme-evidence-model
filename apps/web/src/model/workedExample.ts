import { tx } from '../i18n'
import { handoverModel } from './handover'
import { holdoutShare } from './holdout'
import { normalCdf } from '@repo/math'
import { leaf, rest } from './terms'
import type { Model } from './types'

const ITEM_IDS = ['a_untested_gun', 'height']
const HYP_IDS = ['andersson_alone', 'engstrom_alone', 'someone_else_lone']
/** Most witnesses' height range, for this simplified example only (the full model uses each witness's estimate). */
const RANGE_MIN = 180
const RANGE_MAX = 185

/**
 * Worked example (handover §0 item 11): 3 hypotheses, 2 evidence items, lone branch only.
 * Uses the same parameters as the full model, so changing one changes both.
 * Simplified on purpose: no weapon-type item, so Engström and "someone else" don't need a gun here.
 */
export const workedExample: Model = {
  branches: handoverModel.branches.filter((b) => b.id === 'lone'),
  hypotheses: handoverModel.hypotheses.filter((h) => HYP_IDS.includes(h.id)),
  inputs: handoverModel.inputs,
  presets: handoverModel.presets,
  derive: handoverModel.derive,
  prior: (v) => {
    const pool = v.people_within_reach * v.share_men * v.share_men_age_30_44 * v.share_living_alone
    const a = leaf(tx('One male in the pool: 1 / pool', 'En man i urvalet: 1 / urval'), 1 / pool, {
      input: ['people_within_reach', 'share_men', 'share_men_age_30_44', 'share_living_alone'],
    })
    const e = leaf(tx('One of the men out near the corner: 1 / street pool', 'En av männen ute nära hörnet: 1 / gaturval'), 1 / v.street_pool_men, {
      input: ['people_out_near_scene', 'share_men', 'share_alone'],
    })
    return { andersson_alone: a, engstrom_alone: e, someone_else_lone: rest(tx('Everyone else', 'Alla andra'), [a, e]) }
  },
  items: handoverModel.items
    .filter((i) => ITEM_IDS.includes(i.id))
    .map((i) => ({
      ...i,
      density: undefined,
      breakdown:
        i.id === 'a_untested_gun'
          ? (v) => {
              const kn = leaf(tx('If innocent: an owner who holds out (q)', 'Om oskyldig: en ägare som håller sig undan (q)'), holdoutShare(v).mean, {
                input: 'innocent_holdouts',
              })
              return { andersson_alone: leaf(tx('If guilty ≈ 1', 'Om skyldig ≈ 1'), 1), engstrom_alone: kn, someone_else_lone: kn }
            }
          : (v) => {
              // Simplified on purpose: a fixed 180–185 cm range, inside or not.
              const share = normalCdf(RANGE_MAX, v.height_mean_cm, v.height_sd_cm) - normalCdf(RANGE_MIN, v.height_mean_cm, v.height_sd_cm)
              const inside = leaf(tx('Counted as inside the witnesses’ range', 'Räknas som inom vittnenas spann'), 1)
              return {
                andersson_alone: inside,
                engstrom_alone: inside,
                someone_else_lone: leaf(tx(`Share of men from ${RANGE_MIN} to ${RANGE_MAX} cm`, `Andel män från ${RANGE_MIN} till ${RANGE_MAX} cm`), share, {
                  input: ['height_mean_cm', 'height_sd_cm'],
                }),
              }
            },
    })),
}
