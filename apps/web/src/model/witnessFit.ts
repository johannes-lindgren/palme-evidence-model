import { constantOf, type CalcTree, type Expr, type Vector } from '@repo/calc'
import { makeFormat } from '@repo/format'
import { tx, type Text } from '../i18n'

/**
 * The witnesses' description of one feature (age, height), worked out the same way for each: what they said
 * together, and how unsure they are together. One builder, so the two features cannot drift apart.
 */

const en = makeFormat('en')
const sv = makeFormat('sv')

/** √(π/2): an average miss as a bell curve's SD. */
const SD_PER_MISS: Expr = { kind: 'sqrt', x: { kind: 'frac', num: [{ kind: 'const', value: Math.PI, tex: '\\pi' }], den: [{ kind: 'num', value: 2 }] } }
/** 1 − 1/n: the part of the witnesses' own errors that averages out over n of them. */
const averagesOut = (n: number): Expr => ({ kind: 'oneMinus', x: { kind: 'frac', num: [], den: [{ kind: 'num', value: n }] } })

/** What the witnesses said, together: the average of what each said (a range: its middle). */
export function witnessSaid(id: string, over: Vector<Text>, n: number, unit: string): CalcTree<Text> {
  return {
    id,
    title: tx('What the witnesses said, together', 'Vad vittnena sa, tillsammans'),
    description: tx('The average of what they said (a range: its middle).', 'Medelvärdet av vad de sa (ett spann: dess mitt).'),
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
}): CalcTree<Text> {
  const { n, unit } = o
  const sd = constantOf(SD_PER_MISS)
  return {
    id: o.id,
    title: tx('How unsure they are, together (SD)', 'Hur osäkra de är, tillsammans (SD)'),
    description: tx(
      `More witnesses average out their own errors, but not what they share: ${o.shared.en}. So ${n} witnesses are not ${n} separate checks.`,
      `Fler vittnen jämnar ut sina egna fel, men inte det de delar: ${o.shared.sv}. ${n} vittnen är alltså inte ${n} separata kontroller.`,
    ),
    // One witness's error as an SD, squared, minus the part of it that averages out: a formula reads faster than the boxes.
    display: 'formula',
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
            title: tx('One witness’s error, squared', 'Ett vittnes fel, i kvadrat'),
            steps: [
              { op: 'start', title: tx('How far off one witness is, on average', 'Hur fel ett vittne har, i snitt'), value: { input: o.meanError }, unit },
              {
                op: 'times',
                title: tx('As a bell curve’s SD', 'Som en klockkurvas SD'),
                line: tx(
                  `The same uncertainty, other unit: SD = average miss × √(π/2), about ${en.round(sd.constant, 2)}.`,
                  `Samma osäkerhet, annan enhet: SD = snittfel × √(π/2), ungefär ${sv.round(sd.constant, 2)}.`,
                ),
                by: sd,
                unit,
                id: o.errorSdId,
              },
              { op: 'square', title: tx('Squared', 'I kvadrat'), unit: '' },
            ],
          },
          {
            title: tx('Minus what averages out', 'Minus det som jämnas ut'),
            negate: true,
            steps: [
              {
                op: 'start',
                title: tx('Their own errors', 'Deras egna fel'),
                line: tx('How much they disagree with each other.', 'Hur mycket de skiljer sig från varandra.'),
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
