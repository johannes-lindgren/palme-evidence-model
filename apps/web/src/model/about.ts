import type { EvidenceItem, Hypothesis, Model } from './types'

/** Plot cases named in an item's appliesTo, and the hypothesis that holds them. */
// A plot with Andersson's gun is part of his one case (he shot him) until something says he was hired.
const PLOT_HYP: Record<string, string> = { hired: 'andersson_alone', assassin: 'other_plot' }

/** Whether a name in an item's appliesTo (a suspect, or a plot case) means this case. */
const names = (h: Hypothesis, name: string) => (PLOT_HYP[name] ? h.id === PLOT_HYP[name] : h.suspect === name)

/** The cases a piece of evidence is about, in the order it names them; none for evidence about everyone. */
export const casesOf = (model: Model, i: EvidenceItem): (Hypothesis | undefined)[] => (i.appliesTo === 'shared' ? [] : i.appliesTo.map((s) => model.hypotheses.find((h) => names(h, s))))

/**
 * The evidence that bears on one case, as the model has it: what is about everyone or about that case, and every
 * piece that is a factor of its own, since Bayes' rule multiplies each of those into every case (what points to
 * another suspect points away from this one). So the list for a case holds everything its tree counts.
 */
export function evidenceFor(model: Model, hypId: string): EvidenceItem[] {
  const h = model.hypotheses.find((x) => x.id === hypId)
  const about = (i: EvidenceItem) => i.appliesTo !== 'shared' && !!h && i.appliesTo.some((s) => names(h, s))
  // What names him comes before what only names a plot that is part of his case.
  const byName = (i: EvidenceItem) => i.appliesTo !== 'shared' && !!h?.suspect && i.appliesTo.includes(h.suspect)
  const mine = model.items.filter((i) => !!i.counted || i.appliesTo === 'shared' || about(i))
  return [...mine.filter((i) => !about(i) || byName(i)), ...mine.filter((i) => about(i) && !byName(i))]
}
