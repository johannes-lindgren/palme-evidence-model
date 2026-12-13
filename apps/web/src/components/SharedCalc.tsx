import { CalcTreeView } from '@repo/calc-view'
import type { Model, Values } from '../model/types'
import { useCalcContext } from './calcContext'
import { sharedResults } from './sharedCalcs'

/**
 * A shared calculation drawn in full inside a suspect's tree, as if it were written there
 * (folded at first there, so the tree reads as its main pieces).
 */
export default function SharedCalc({
  treeId,
  model,
  values,
  onOpen,
  hideResult,
  corner,
  startCollapsed,
  formulas,
}: {
  treeId: string
  model: Model
  values: Values
  onOpen?: (id: string) => void
  /** Leave out the result at the bottom, when the arrow under it already shows it. */
  hideResult?: boolean
  /** The corner, when it should show the operation (÷ 14,000 people) rather than the result. */
  corner?: string
  /** Start folded: only the title and the value. */
  startCollapsed?: boolean
  /** false: boxes only, no formulas (the suspect's tree). */
  formulas?: boolean
}) {
  const base = useCalcContext(model, values, onOpen)
  const ctx = formulas === undefined ? base : { ...base, formulas }
  const r = sharedResults(model, values)[treeId]
  if (!r) return null
  return <CalcTreeView result={r} ctx={ctx} hideResult={hideResult} corner={corner} startCollapsed={startCollapsed} />
}
