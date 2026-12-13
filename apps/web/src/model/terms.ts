import type { Text } from '../i18n'

/**
 * A breakdown of a number into parts, so the app can show how it was built.
 * The model computes its numbers from these terms, so what is shown is what is used.
 */
export type Term = { kind: 'leaf'; label: Text; value: number; input?: string | string[]; note?: Text; calc?: string } | { kind: 'and' | 'or' | 'rest'; label: Text; note?: Text; terms: Term[] }

interface Opts {
  /** Id(s) of the model inputs this number comes from, to show their sources. */
  input?: string | string[]
  note?: Text
  /** Id of the shared calculation tree this number comes from; the tabs draw that tree inline. */
  calc?: string
}

/** A single number. */
export function leaf(label: Text, value: number, opts: Opts = {}): Term {
  return { kind: 'leaf', label, value, ...opts }
}

/** All parts must happen: multiply. */
export function and(label: Text, terms: Term[], note?: Text): Term {
  return { kind: 'and', label, terms, note }
}

/** Any one of the parts (mutually exclusive): add. */
export function or(label: Text, terms: Term[], note?: Text): Term {
  return { kind: 'or', label, terms, note }
}

/** Whatever is left: 1 minus the parts. */
export function rest(label: Text, terms: Term[], note?: Text): Term {
  return { kind: 'rest', label, terms, note }
}

/** Input ids of a single term, always as a list. */
export function inputIds(t: Term): string[] {
  if (t.kind !== 'leaf' || !t.input) return []
  return Array.isArray(t.input) ? t.input : [t.input]
}

/** Ids of the shared calculation trees a breakdown uses. */
export function calcsOf(t: Term, into: Set<string> = new Set()): Set<string> {
  if (t.kind === 'leaf') {
    if (t.calc) into.add(t.calc)
  } else {
    for (const x of t.terms) calcsOf(x, into)
  }
  return into
}

/** Ids of all inputs a breakdown uses. */
export function inputsOf(t: Term, into: Set<string> = new Set()): Set<string> {
  if (t.kind === 'leaf') {
    for (const id of inputIds(t)) into.add(id)
  } else {
    for (const x of t.terms) inputsOf(x, into)
  }
  return into
}

export function valueOf(t: Term): number {
  switch (t.kind) {
    case 'leaf':
      return t.value
    case 'and':
      return t.terms.reduce((a, x) => a * valueOf(x), 1)
    case 'or':
      return t.terms.reduce((a, x) => a + valueOf(x), 0)
    case 'rest':
      return 1 - t.terms.reduce((a, x) => a + valueOf(x), 0)
  }
}
