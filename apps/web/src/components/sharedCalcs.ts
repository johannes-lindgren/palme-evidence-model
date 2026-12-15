import { modelResults } from '../model/bayes'
import type { Model, Values } from '../model/types'

/** The model's calculations, evaluated: the shared counts and every other one a text or a card can name. */
export function sharedResults(model: Model, values: Values) {
  return modelResults(model, values)
}

/** Input ids a shared calculation uses, so a box can leave them out of its own list. */
export function sharedInputs(model: Model, values: Values, treeId: string): Set<string> {
  const r = sharedResults(model, values)[treeId]
  return new Set(r ? r.steps.flatMap((s) => s.inputs) : [])
}
