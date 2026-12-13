/**
 * The library: sources (reports, articles, records) and write-ups (our own analyses of a question,
 * citing sources). Inputs, evidence and calculation trees refer to entries by id.
 */
import type { Text } from '../i18n'

export type SourceKind = 'report' | 'article' | 'record' | 'bill' | 'website' | 'list'

export interface Source {
  id: string
  kind: SourceKind
  /** Citation title, in the source's own language. */
  title: string
  author?: string
  /** Year, or a full date. */
  date?: string
  url?: string
  /** What it is and what we use it for. */
  note?: Text
}

export interface WriteUp {
  id: string
  kind: 'writeup'
  title: Text
  /** One or two sentences, shown in lists. */
  summary: Text
  /** Markdown. */
  body: Text
  /** When it was last updated (ISO date). */
  date: string
  /** Sources it cites. */
  sources: string[]
}

export type Entry = Source | WriteUp
