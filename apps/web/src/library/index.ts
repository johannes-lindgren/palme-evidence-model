import { INPUT_REFS, ITEM_REFS, TREE_REFS } from './refs'
import { SOURCES } from './sources'
import type { Entry } from './types'
import { WRITEUPS } from './writeups'

export type { Entry, Source, SourceKind, WriteUp } from './types'
export { SOURCES } from './sources'
export { WRITEUPS } from './writeups'
export { INPUT_REFS, ITEM_REFS, TREE_REFS } from './refs'

const BY_ID = new Map<string, Entry>([...WRITEUPS, ...SOURCES].map((e) => [e.id, e]))

/** An id without its view ("assassination-cases#like-palme" → "assassination-cases"). */
export const baseId = (id: string) => id.split('#')[0]

/** The entry with this id (or view of it), if any. */
export const entry = (id: string): Entry | undefined => BY_ID.get(baseId(id))

/** What refers to an entry: inputs, evidence, trees, and write-ups that cite it. */
export function citedBy(id: string): { inputs: string[]; items: string[]; trees: string[]; writeups: string[] } {
  const users = (refs: Record<string, string[]>) => Object.keys(refs).filter((k) => refs[k].some((r) => baseId(r) === id))
  return {
    inputs: users(INPUT_REFS),
    items: users(ITEM_REFS),
    trees: users(TREE_REFS),
    writeups: WRITEUPS.filter((w) => w.sources.includes(id)).map((w) => w.id),
  }
}
