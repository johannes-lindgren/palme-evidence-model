import type { Vector } from '@repo/calc'
import { tx, type Text } from '../i18n'

/**
 * Men living in Stockholm municipality on 31 December 1985, by age: index 0 is age 0, the last is
 * 100 and over. Statistics Sweden (SCB), table BE0101A/BefolkningNy, region 0180 Stockholm, men,
 * 1985. Total 306,777.
 */
export const MEN_BY_AGE_1985 = [
  3758, 3506, 3342, 3220, 3221, 3168, 2945, 2706, 2659, 2765, 2569, 2834, 2769, 2782, 2751, 2569, 2481, 2496, 2987, 3282, 3807, 4567, 4656, 4954, 5401, 5458, 5929, 6102, 6333, 6215, 6056, 5857, 5828,
  5732, 5377, 5266, 5170, 5355, 5205, 5287, 5093, 4963, 4621, 4233, 3594, 3306, 3305, 3128, 2892, 2833, 2835, 2751, 2750, 2937, 2989, 3113, 3010, 3332, 3383, 3530, 3723, 3828, 3918, 3937, 4244, 4442,
  3549, 3419, 3363, 3204, 3059, 2982, 3013, 2930, 2645, 2519, 2352, 1973, 1890, 1584, 1438, 1238, 1052, 964, 747, 618, 509, 421, 331, 273, 190, 139, 102, 74, 53, 34, 27, 13, 8, 6, 3,
]

export const MEN_BY_AGE_SOURCE = 'https://www.statistikdatabasen.scb.se/pxweb/sv/ssd/START__BE__BE0101__BE0101A/BefolkningNy/'

/** The same, as a vector for the calculation trees: keyed by age, at the middle of each year of age (37.5 for those aged 37). */
export const MEN_BY_AGE_VECTOR: Vector<Text> = {
  id: 'men_by_age',
  title: tx('Men in Stockholm by age (SCB, 1985)', 'Män i Stockholm efter ålder (SCB, 1985)'),
  unit: 'men',
  symbol: 'n',
  key: { title: tx('Age', 'Ålder'), unit: 'years', symbol: 'a' },
  entries: MEN_BY_AGE_1985.map((value, age) => ({ key: age + 0.5, value })),
  source: MEN_BY_AGE_SOURCE,
}
