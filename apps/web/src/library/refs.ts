/**
 * Which library entries each input, piece of evidence and calculation tree refers to.
 * Ids are write-up or source ids; write-ups first.
 */
export const INPUT_REFS: Record<string, string[]> = {
  illegal_guns_sweden: ['illegal-guns', 'sou-1989-44', 'svt-2011-illegal-guns'],
  illegal_handgun_share: ['illegal-guns', 'sou-1989-44', 'svenskjakt-rps-1995'],
  illegal_share_killings: ['illegal-guns', 'sou-1989-44'],
  licensed_handguns_sweden: ['illegal-guns', 'swedishprepper-2015'],
  licensed_357_stockholm: ['sou-1999-88'],
  innocent_holdouts: ['sou-1999-88'],
  crime_guns_borrowed: ['bjs-2019-gun-sources'],
  crime_guns_owned_unlicensed: ['bjs-2019-gun-sources'],
  leader_attacks: ['plot-base-rate', 'assassination-cases#like-palme'],
  leader_attacks_plots: ['plot-base-rate', 'assassination-cases#like-palme'],
}

export const ITEM_REFS: Record<string, string[]> = {
  plot_base_rate: ['plot-base-rate', 'assassination-cases#like-palme'],
  weapon_type: ['illegal-guns'],
  e_gun: ['illegal-guns'],
  p_gun: ['illegal-guns'],
  a_suicide: ['police-2008-andersson-death'],
}

export const TREE_REFS: Record<string, string[]> = {
  illegal_357_per_man: ['illegal-guns', 'sou-1989-44'],
  borrowed_357_per_man: ['bjs-2019-gun-sources'],
  plot: ['plot-base-rate', 'assassination-cases', 'jones-olken-2009', 'fein-vossekuil-1998'],
}
