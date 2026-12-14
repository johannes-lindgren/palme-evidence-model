import { createContext, useContext } from 'react'
import type { ViewContext } from '@repo/calc-view'
import { useI18n, type Text } from '../i18n'
import type { Model, Values } from '../model/types'
import { ParamSummary } from './ParamField'
import VectorInfo from './VectorInfo'

/**
 * How a "go to where it is calculated" link finds its definition, when the app has more than one page (the shared
 * calculations have a page of their own). Unset: scroll to it on this page.
 */
export const RefJumpContext = createContext<((id: string) => void) | undefined>(undefined)

/** How this app writes calculation trees: translated labels, counts and probabilities, inputs. */
export function useCalcContext(model: Model, values: Values, onOpen?: (id: string) => void): ViewContext<Text> {
  const { t, f, ui, lang } = useI18n()
  const onRef = useContext(RefJumpContext)
  // Whole counts exactly (483), others to two significant figures (4.8, 16), with the language's
  // separators: 14,000 / 14 000.
  const num = (x: number) => {
    const whole = Math.abs(x - Math.round(x)) < 1e-6
    return (whole ? Math.round(x) : Number(x.toPrecision(2))).toLocaleString(lang === 'sv' ? 'sv-SE' : 'en-GB')
  }
  const format = (x: number, unit: string): string => {
    if (unit === 'probability') return f.chance(x)
    if (unit === 'people') return ui.people(num(x))
    if (unit === 'guns') return ui.guns(num(x))
    if (unit === 'handguns') return ui.handguns(num(x))
    if (unit === '357s') return ui.revolvers357(num(x))
    if (unit === 'attacks') return ui.attacks(num(x))
    if (unit === 'factor') return f.factor(x)
    if (unit === 'years') return ui.years(String(Math.round(x * 100) / 100).replace('.', lang === 'sv' ? ',' : '.'))
    // A step's multiplier: three significant figures, so × 1.25 is not shown as × 1.3.
    if (unit === 'operand') return Math.abs(x - Math.round(x)) < 1e-6 ? num(x) : Number(x.toPrecision(3)).toLocaleString(lang === 'sv' ? 'sv-SE' : 'en-GB')
    return num(x)
  }
  return {
    label: (l) => t(l),
    format,
    // A list of numbers given as data (what each witness said, men by age), with its sources.
    vector: (v) => <VectorInfo v={v} format={format} />,
    inputs: (ids, prefix) => <ParamSummary inputs={ids.map((id) => model.inputs.find((i) => i.id === id)).filter((i) => !!i)} values={values} prefix={prefix} />,
    onOpen,
    onRef,
    toggleLabel: (open) => (open ? ui.collapseNode : ui.expandNode),
    formulaWhere: ui.formulaWhere,
    refLabel: ui.goToDefinition,
    displayLabel: (formula) => (formula ? ui.showAsBoxes : ui.showAsFormula),
    // Whole numbers exactly (8,358,139, as in the inputs), others to three significant figures; the language's separators.
    formulaNumber: (x) => (Number.isInteger(x) ? x : Number(x.toPrecision(3))).toLocaleString(lang === 'sv' ? 'sv-SE' : 'en-GB'),
  }
}
