import type { Range } from '@repo/calc'
import { WITNESS_AGE_INPUTS } from './witnessAges'
import { WITNESS_HEIGHT_INPUTS } from './witnessHeights'

/**
 * What each parameter can be, both ends included. A value outside its range is kept, but its field is marked and
 * whatever is worked out from it shows an error instead of a number. A share counted as x of n is here by its count x:
 * at least 0 (and never more than n).
 */
const CHANCE: Range = { min: 0, max: 1 }
const COUNT: Range = { min: 1 }
/** A number of people, guns or events there may be none of. */
const NONE_OR_MORE: Range = { min: 0 }
const HEIGHT_CM: Range = { min: 100, max: 250 }
const AGE: Range = { min: 0, max: 120 }

/** The n of a share counted as x of n: there may be no one else to count. */
export const TOTAL_RANGE: Range = NONE_OR_MORE

export const RANGES: Record<string, Range> = {
  people_within_reach: COUNT,
  share_men: CHANCE,
  share_men_age_30_44: CHANCE,
  share_living_alone: CHANCE,
  men_stockholm: COUNT,
  licensed_357_stockholm: COUNT,
  test_clearance_error: CHANCE,
  local_share_of_county: CHANCE,
  crime_guns_borrowed: CHANCE,
  crime_guns_owned_unlicensed: CHANCE,
  coat_prob: CHANCE,
  q_coat: CHANCE,
  q_jacket: CHANCE,
  height_mean_cm: HEIGHT_CM,
  height_sd_cm: { min: 0.1, max: 100 },
  innocent_holdouts: NONE_OR_MORE,
  mp_share: NONE_OR_MORE,
  mp_access_andersson: CHANCE,
  mp_lot_match: CHANCE,
  sweden_population: COUNT,
  people_out_near_scene: COUNT,
  share_alone: CHANCE,
  illegal_guns_sweden: NONE_OR_MORE,
  illegal_handgun_share: CHANCE,
  licensed_handguns_sweden: COUNT,
  killer_hands_in_gun: CHANCE,
  suicide_if_guilty: CHANCE,
  suicide_if_innocent: CHANCE,
  suicide_at_door_if_guilty: CHANCE,
  suicide_at_door_if_innocent: CHANCE,
  leader_attacks: COUNT,
  leader_attacks_plots: NONE_OR_MORE,
  leader_attacks_handgun: NONE_OR_MORE,
  illegal_share_killings: CHANCE,
  range_quit_timing: CHANCE,
  board_claim_true: CHANCE,
  board_absence_if_guilty: CHANCE,
  unfound_if_guilty: CHANCE,
  gun_leaves_circulation: CHANCE,
  gun_years_unfound: NONE_OR_MORE,
  guns_seized_per_year: NONE_OR_MORE,
  seized_share_shooting: CHANCE,
  criminal_guns_sweden_now: COUNT,
  board_meetings_per_year: NONE_OR_MORE,
  board_years: NONE_OR_MORE,
  height_witness_mean_error: { min: 0, max: 100 },
  height_witness_disagreement_sd: { min: 0, max: 100 },
  andersson_height_cm: HEIGHT_CM,
  engstrom_height_cm: HEIGHT_CM,
  pettersson_height_cm: HEIGHT_CM,
  andersson_wore_coat: CHANCE,
  engstrom_wore_coat: CHANCE,
  pettersson_wore_coat: CHANCE,
  age_witness_mean_error: { min: 0, max: 100 },
  age_witness_disagreement_sd: { min: 0, max: 100 },
  andersson_looked_age_photo: AGE,
  engstrom_age: AGE,
  pettersson_age: AGE,
  ...Object.fromEntries(WITNESS_HEIGHT_INPUTS.map((i) => [i.id, HEIGHT_CM])),
  ...Object.fromEntries(WITNESS_AGE_INPUTS.map((i) => [i.id, AGE])),
}
