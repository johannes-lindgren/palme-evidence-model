import type { ViewContext } from '@repo/calc-view'
import { useI18n, type Text } from '../i18n'
import { TREE_REFS } from '../library'
import type { Model, Values } from '../model/types'
import { RefLinks } from './Library'
import { ParamSummary } from './ParamField'

/** How this app writes calculation trees: translated labels, counts and probabilities, inputs. */
export function useCalcContext(model: Model, values: Values, onOpen?: (id: string) => void): ViewContext<Text> {
  const { t, f, ui, lang } = useI18n()
  // Whole counts exactly (483), others to two significant figures (4.8, 16), with the language's
  // separators: 14,000 / 14 000.
  const num = (x: number) => {
    const whole = Math.abs(x - Math.round(x)) < 1e-6
    return (whole ? Math.round(x) : Number(x.toPrecision(2))).toLocaleString(lang === 'sv' ? 'sv-SE' : 'en-GB')
  }
  return {
    label: (l) => t(l),
    format: (x, unit) => {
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
    },
    inputs: (ids, prefix) => <ParamSummary inputs={ids.map((id) => model.inputs.find((i) => i.id === id)).filter((i) => !!i)} values={values} prefix={prefix} />,
    onOpen,
    treeLinks: (id) => <RefLinks ids={TREE_REFS[id] ?? []} />,
    toggleLabel: (open) => (open ? ui.collapseNode : ui.expandNode),
    formulaWhere: ui.formulaWhere,
    refLabel: ui.goToDefinition,
    displayLabel: (formula) => (formula ? ui.showAsBoxes : ui.showAsFormula),
    // Whole numbers exactly (8,358,139, as in the inputs), others to three significant figures; the language's separators.
    formulaNumber: (x) => (Number.isInteger(x) ? x : Number(x.toPrecision(3))).toLocaleString(lang === 'sv' ? 'sv-SE' : 'en-GB'),
  }
}
