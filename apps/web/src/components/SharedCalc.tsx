import { CalcTreeView } from '@palme/calc-view'
import type { Model, Values } from '../model/types'
import { useCalcContext } from './calcContext'
import { sharedResults } from './sharedCalcs'

/**
 * A shared calculation drawn in full inside a suspect's tree, as if it were written there.
 */
export default function SharedCalc({
  treeId,
  model,
  values,
  onOpen,
  hideResult,
  corner,
}: {
  treeId: string
  model: Model
  values: Values
  onOpen?: (id: string) => void
  /** Leave out the result at the bottom, when the arrow under it already shows it. */
  hideResult?: boolean
  /** The corner, when it should show the operation (÷ 14,000 people) rather than the result. */
  corner?: string
}) {
  const ctx = useCalcContext(model, values, onOpen)
  const r = sharedResults(model, values)[treeId]
  if (!r) return null
  return <CalcTreeView result={r} ctx={ctx} hideResult={hideResult} corner={corner} />
}
