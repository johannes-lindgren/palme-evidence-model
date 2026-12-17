import { constantOf, type CalcTree, type Expr, type Vector } from '@repo/calc'
import { tx, type Text } from '../i18n'

/**
 * The witnesses' description of one feature (age, height), worked out the same way for each: what they said
 * together, and how unsure they are together. One builder, so the two features cannot drift apart.
 */

/** √(π/2): an average miss as a bell curve's SD. */
const SD_PER_MISS: Expr = { kind: 'sqrt', x: { kind: 'frac', num: [{ kind: 'const', value: Math.PI, tex: '\\pi' }], den: [{ kind: 'num', value: 2 }] } }
/** 1 − 1/n: the part of the witnesses' own errors that averages out over n of them. */
const averagesOut = (n: number): Expr => ({ kind: 'oneMinus', x: { kind: 'frac', num: [], den: [{ kind: 'num', value: n }] } })

/** What the witnesses said, together: the average of what each said (title: e.g. Average witness height). */
export function witnessSaid(id: string, over: Vector<Text>, n: number, unit: string, title: Text): CalcTree<Text> {
  return {
    id,
    title,
    symbol: '\\mu',
    steps: [{ op: 'average', title: tx(`The average of the ${n} witnesses`, `Medelvärdet av de ${n} vittnena`), over, unit }],
  }
}

/**
 * How unsure the n witnesses are together (SD): one witness's error as an SD, squared, minus the part of their own
 * errors that averages out over n. shared: what they all share, so it does not average out.
 */
export function witnessUnsure(o: {
  id: string
  n: number
  unit: string
  shared: Record<'en' | 'sv', string>
  meanError: string
  disagreement: string
  errorSdId: string
  symbols: Record<string, string>
  backTo: Record<'en' | 'sv', string>
  /** The unit, written after a title: cm, years. */
  units: Record<'en' | 'sv', string>
}): CalcTree<Text> {
  const { n, unit } = o
  const sd = constantOf(SD_PER_MISS)
  return {
    id: o.id,
    title: tx(`Witnesses’ joint standard error (${o.units.en})`, `Vittnenas samlade standardfel (${o.units.sv})`),
    description: tx(
      `Their own errors average out, shared ones don’t: ${o.shared.en}.`,
      `Egna fel jämnas ut, delade inte: ${o.shared.sv}.`,
    ),
    // One witness's error as an SD, squared, minus the part of it that averages out: a formula reads faster than the boxes.
    symbol: '\\sigma',
    symbols: { [o.meanError]: o.symbols.meanError, [o.disagreement]: o.symbols.disagreement, [o.errorSdId]: o.symbols.errorSd },
    steps: [
      {
        op: 'sum',
        title: tx('Variance left', 'Kvar av variansen'),
        line: tx('Variances add up, SDs don’t.', 'Varianser kan adderas, inte SD.'),
        unit: '',
        branches: [
          {
            title: tx(`Witness variance (${o.units.en}²)`, `Vittnenas varians (${o.units.sv}²)`),
            steps: [
              { op: 'start', title: tx('Witness average miss', 'Vittnenas snittfel'), value: { input: o.meanError }, unit },
              {
                op: 'times',
                title: tx(`Witness standard error (${o.units.en})`, `Vittnenas standardfel (${o.units.sv})`),
                line: tx('The average miss as a bell curve’s width.', 'Snittfelet som en klockkurvas bredd.'),
                by: sd,
                unit,
                id: o.errorSdId,
              },
              { op: 'square', title: tx('Squared', 'I kvadrat'), unit: '' },
            ],
          },
          {
            title: tx(`Variance that averages out (${o.units.en}²)`, `Varians som jämnas ut (${o.units.sv}²)`),
            negate: true,
            steps: [
              {
                op: 'start',
                title: tx('Their own errors', 'Deras egna fel'),
                line: tx('How much they disagree.', 'Hur oeniga de är.'),
                value: { input: o.disagreement },
                unit,
              },
              { op: 'min', title: tx('At most the whole error', 'Högst hela felet'), by: { ref: o.errorSdId } },
              { op: 'square', title: tx('Squared', 'I kvadrat'), unit: '' },
              { op: 'times', title: tx(`The part that averages out over ${n}`, `Den del som jämnas ut över ${n}`), by: constantOf(averagesOut(n)) },
            ],
          },
        ],
      },
      { op: 'sqrt', title: tx(`Square root, back to ${o.backTo.en}`, `Kvadratroten, tillbaka till ${o.backTo.sv}`), unit },
    ],
  }
}
