import { switchable, totalOf } from '@repo/calc'
import { fillText } from '@repo/format'
import { sharedResults } from './sharedCalcs'
import { rangesOf } from '../model/bayes'
import { createContext, useContext } from 'react'
import type { Folds, ViewContext } from '@repo/calc-view'
import { useI18n, type Text } from '../i18n'
import type { Input, Model, Values } from '../model/types'
import { ParamSummary, ValueEdit } from './ParamField'
import { boxControls, evidenceControls } from './evidenceSwitch'
import VectorInfo from './VectorInfo'

/**
 * How a "go to where it is calculated" link finds its definition, when the app has more than one page (the shared
 * calculations have a page of their own). Unset: scroll to it on this page.
 */
export const RefJumpContext = createContext<((id: string) => void) | undefined>(undefined)

/** The calculations of a model that can be switched off: used only where an operator has an identity (see switchable). */
const switchables = new WeakMap<Model, Set<string>>()
export function switchableOf(model: Model): Set<string> {
  let s = switchables.get(model)
  if (!s) {
    s = switchable(model.trees)
    switchables.set(model, s)
  }
  return s
}

/** The view's exceptions to which boxes start folded (a suspect's tree sets them from the model); none elsewhere. */
export const FoldsContext = createContext<Folds>({})

/** How this app writes calculation trees: translated labels, counts and probabilities, inputs. */
export function useCalcContext(model: Model, values: Values, onOpen?: (id: string) => void): ViewContext<Text> {
  const { t, f, ui } = useI18n()
  const onRef = useContext(RefJumpContext)
  const folds = useContext(FoldsContext)
  // Whole counts exactly (483), others to four significant figures (1.006, 0.002079, 16.2),
  // with the language's separators: 14,000 / 14 000.
  const num = f.count
  const format = (x: number, unit: string): string => {
    if (unit === 'probability') return f.chance(x)
    if (unit === 'people') return ui.people(num(x))
    if (unit === 'guns') return ui.guns(num(x))
    if (unit === 'handguns') return ui.handguns(num(x))
    if (unit === '357s') return ui.revolvers357(num(x))
    if (unit === 'attacks') return ui.attacks(num(x))
    if (unit === 'factor') return f.factor(x)
    if (unit === 'years') return ui.years(f.round(x, 2))
    // A step's multiplier: three significant figures, so × 1.25 is not shown as × 1.3.
    if (unit === 'operand') return Math.abs(x - Math.round(x)) < 1e-6 ? num(x) : f.sig3(x)
    return num(x)
  }
  // An input by id; the n of a share counted as x of n is shown as its own line, named after the share.
  const inputOf = (id: string): Input | undefined => {
    const own = model.inputs.find((i) => i.id === id)
    if (own) return own
    const share = model.inputs.find((i) => i.total !== undefined && totalOf(i.id) === id)
    return share && { id, label: ui.totalOfShare(t(share.label)), value: share.total!, status: share.status, source: share.source, range: rangesOf(model)[id] }
  }
  // A value named in a text as {{id}} (an input) or {{tree_id}} (a shared calculation's result) is filled in from the
  // current values, so the text follows an edit.
  const nodes = sharedResults(model, values)
  const fill = (s: string) => fillText(s, (id) => values[id] ?? (nodes[id] && (nodes[id].ok ? nodes[id].value : NaN)), f)
  return {
    label: (l) => fill(t(l)),
    folds,
    format,
    error: (e) => ui.errors[e.kind],
    passedOn: (e) => ui.passedOn[e.kind],
    // A list of numbers given as data (what each witness said, men by age), with its sources.
    vector: (v) => <VectorInfo v={v} format={format} edit={(id) => <ValueEdit id={id} label={t(inputOf(id)?.label ?? id)} values={values} range={rangesOf(model)[id]} />} />,
    inputs: (ids, prefix) => <ParamSummary inputs={ids.map(inputOf).filter((i) => !!i)} values={values} prefix={prefix} />,
    editValue: (id) => <ValueEdit id={id} label={t(inputOf(id)?.label ?? id)} values={values} range={rangesOf(model)[id]} />,
    inputLabel: (id) => {
      const i = inputOf(id)
      return i ? (i.unit && i.unit !== '0/1' ? `${t(i.label)} (${i.unit})` : t(i.label)) : id
    },
    evidenceControls: (ids) => evidenceControls(ids),
    boxControls: (id, params, title, operation) => boxControls(switchableOf(model).has(id) ? id : undefined, params, title, operation),
    onOpen,
    onRef,
    toggleLabel: (open) => (open ? ui.collapseNode : ui.expandNode),
    formulaWhere: ui.formulaWhere,
    refLabel: ui.goToDefinition,
    displayLabel: (formula) => (formula ? ui.showAsBoxes : ui.showAsFormula),
    // Whole numbers exactly (8,358,139, as in the inputs), others to three significant figures; the language's separators.
    formulaNumber: f.sig3,
  }
}
