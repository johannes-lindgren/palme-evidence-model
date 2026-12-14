import type { Format } from './format'

/** The formats a placeholder may name: each writes one number. */
export const FILL_FORMATS = ['count', 'chance', 'pct', 'num', 'sig3', 'times', 'factor', 'likelier', 'frac', 'value', 'typed'] as const
export type FillFormat = (typeof FILL_FORMATS)[number]

/**
 * A placeholder: {{id}} or {{id:format}}, an id of lower-case letters, digits and underscores. Double braces, so
 * the single braces of the maths in a text (x_{i}, \sqrt{x}) are never taken for one.
 */
export const PLACEHOLDER = /\{\{([a-z0-9_]+)(?::([a-z0-9]+))?\}\}/g

/** The ids and formats of the placeholders in a text. */
export function placeholders(text: string): { id: string; format?: string }[] {
  return [...text.matchAll(PLACEHOLDER)].map((m) => ({ id: m[1], format: m[2] }))
}

/**
 * A text with its numbers filled in from the current values, so it follows an edit: "{{innocent_holdouts_total}}"
 * becomes "482" (written as a count), "{{p:chance}}" "1 in 484". An id the lookup does not know, or a format that
 * does not exist, throws: a text never shows a blank or a stale number.
 */
export function fillText(text: string, lookup: (id: string) => number | undefined, f: Format): string {
  return text.replace(PLACEHOLDER, (_, id: string, format?: string) => {
    const x = lookup(id)
    if (x === undefined) throw new Error(`No value for {{${id}}} in: ${text}`)
    const how = (format ?? 'count') as FillFormat
    if (!FILL_FORMATS.includes(how)) throw new Error(`No format "${format}" for {{${id}}} in: ${text}`)
    return f[how](x)
  })
}
