import type { Format } from '@repo/format'
import type { Text, Ui } from '../i18n'
import type { ItemResult } from '../model/bayes'
import { inputsUsed } from '@repo/calc'
import { likelihoodId } from '../model/ast'
import { modelResults } from '../model/bayes'
import type { EvidenceItem, Hypothesis, Model, Values } from '../model/types'

/**
 * The inputs of an item that concern one person: those in their own formula and in the
 * "someone else" formulas, but none that belong only to another named suspect.
 */
export function inputsFor(model: Model, item: EvidenceItem, values: Values, hId: string): string[] {
  if (!item.counted) return item.inputs
  const me = model.hypotheses.find((h) => h.id === hId)?.suspect
  // What its likelihood calculations read, for him and every case that is not another suspect's.
  const trees = modelResults(model, values)
  const used = new Set<string>()
  for (const h of model.hypotheses) if (!(h.suspect && h.suspect !== me)) inputsUsed(trees[likelihoodId(item.id, h.id)], used)
  return item.inputs.filter((id) => used.has(id))
}

/** Name of a hypothesis inside a sentence: "Andersson", "someone else". */
export function who(h: Hypothesis, t: (x: Text) => string): string {
  const s = t(h.short)
  return h.suspect ? s : s.charAt(0).toLowerCase() + s.slice(1)
}

/** Below this, a change in the odds is too small to talk about. */
const SAME = 0.05

/**
 * True when the item's numbers only make sense as ratios between people
 * (densities, or factors above 1), not as chances.
 */
export const isRelative = (r: ItemResult) => Object.values(r.likelihood).some((x) => x.ok && x.value > 1)

/** How one piece of evidence moves one person's chance, as two or three short sentences; none where it has no value. */
export function explain(r: ItemResult, hId: string, name: string, ui: Ui, f: Format, ref: string): string[] {
  const how = ui.how
  const [factor, likelihood] = [r.lr[hId], r.likelihood[hId]]
  if (likelihood.ok && likelihood.value === 0) return [how.rulesOut(name)]
  if (!factor.ok || !likelihood.ok || factor.value <= 0) return []
  const [lr, guilty] = [factor.value, likelihood.value]
  if (Math.abs(Math.log(lr)) < SAME) return [how.same(name, ref)]
  if (isRelative(r)) return [lr > 1 ? how.better(f.times(lr), name, ref) : how.worse(f.times(1 / lr), name, ref)]
  const otherwise = guilty / lr
  const expected = (p: number) => p > 0.995
  return [
    expected(guilty) ? how.expected(name) : how.ifDid(name, f.chance(guilty)),
    expected(otherwise) ? how.otherwiseExpected(ref) : how.otherwise(f.chance(otherwise), ref),
    lr > 1 ? how.more(f.times(lr), name, ref) : how.less(f.times(1 / lr), name, ref),
  ]
}

/** The factor an item puts on one person's odds: "×370", "÷270", "×1", "×0" when it rules them out. */
export function factorOf(r: ItemResult, hId: string, f: Format): string {
  const [factor, likelihood] = [r.lr[hId], r.likelihood[hId]]
  if (likelihood.ok && likelihood.value === 0) return '×0'
  if (!factor.ok || factor.value <= 0) return '–'
  const lr = factor.value
  if (Math.abs(Math.log(lr)) < SAME) return '×1'
  return f.factor(lr)
}
