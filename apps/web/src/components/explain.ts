import type { Format } from '@repo/format'
import type { Text, Ui } from '../i18n'
import type { ItemResult } from '../model/bayes'
import { inputsOf } from '../model/terms'
import type { EvidenceItem, Hypothesis, Model, Values } from '../model/types'

/**
 * The inputs of an item that concern one person: those in their own formula and in the
 * "someone else" formulas, but none that belong only to another named suspect.
 */
export function inputsFor(model: Model, item: EvidenceItem, values: Values, hId: string): string[] {
  if (!item.breakdown) return item.inputs
  const me = model.hypotheses.find((h) => h.id === hId)?.suspect
  try {
    const terms = item.breakdown(values)
    const used = new Set<string>()
    for (const h of model.hypotheses) if (!(h.suspect && h.suspect !== me) && terms[h.id]) inputsOf(terms[h.id], used)
    return item.inputs.filter((id) => used.has(id))
  } catch {
    return item.inputs
  }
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
export const isRelative = (r: ItemResult) => r.density || Object.values(r.likelihood).some((x) => x > 1)

/** How one piece of evidence moves one person's chance, as two or three short sentences. */
export function explain(r: ItemResult, hId: string, name: string, ui: Ui, f: Format, ref: string): string[] {
  const how = ui.how
  const lr = r.lr[hId]
  const guilty = r.likelihood[hId]
  if (guilty === 0) return [how.rulesOut(name)]
  if (!Number.isFinite(lr) || lr <= 0) return []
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
/** P(E | someone else): the other hypotheses' likelihoods, weighted by their probabilities just before this item. */
export function likelihoodOfRest(r: ItemResult, hId: string): number {
  let w = 0
  let sum = 0
  for (const [g, p] of Object.entries(r.before)) {
    if (g === hId) continue
    w += p
    sum += p * (r.likelihood[g] ?? 0)
  }
  return w > 0 ? sum / w : NaN
}

export function factorOf(r: ItemResult, hId: string, f: Format): string {
  if (r.likelihood[hId] === 0) return '×0'
  const lr = r.lr[hId]
  if (!Number.isFinite(lr) || lr <= 0) return '–'
  if (Math.abs(Math.log(lr)) < SAME) return '×1'
  return f.factor(lr)
}
