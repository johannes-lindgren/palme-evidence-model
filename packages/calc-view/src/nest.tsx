import { createContext, useContext, type ReactNode } from 'react'

/** How deep the enclosing frame or box sits, inside a NestRoot. Outside one, nothing alternates. */
export const Level = createContext<number | undefined>(undefined)

/**
 * Inside a fork: a fork in one of its branches does not scroll on its own, the outermost one on a backdrop does. A
 * backdrop starts afresh: one drawn in a dialog that was opened from a box inside a fork is a tree of its own.
 */
export const InFork = createContext(false)

/**
 * The background of a frame or box one level deeper than its parent (grey on odd levels, white on
 * even ones), and a wrapper that puts its contents one level deeper still. Outside a NestRoot: the fallback.
 */
export function useNest(fallback: string): { bg: string; inside: (c: ReactNode) => ReactNode } {
  const parent = useContext(Level)
  if (parent === undefined) return { bg: fallback, inside: (c) => c }
  const me = parent + 1
  // Every box the same white: an operation's inputs are drawn above it, not inside it, so depth needs no colour.
  return { bg: 'background.paper', inside: (c) => <Level.Provider value={me}>{c}</Level.Provider> }
}

/** The style of a box's or frame's value in its top left corner. */
export const cornerSx = { position: 'absolute', top: 6, left: 12, fontWeight: 700, fontSize: '1.05rem', lineHeight: 1.6, whiteSpace: 'nowrap' } as const
