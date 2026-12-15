import type { CalcTree, Chain } from './types'

/** Ids of the named steps in a chain, its branches and averages. */
function namedSteps<L>(c: Chain<L>, into: Set<string>): void {
  for (const s of c.steps) {
    if (s.id) into.add(s.id)
    if (s.op === 'sum' || s.op === 'product' || s.op === 'share') for (const b of s.branches) namedSteps(b, into)
    if (s.op === 'average' && s.of) namedSteps(s.of, into)
  }
}

/**
 * The same calculation under a prefix: every tree and named step it defines is renamed, and so is every reference to
 * them and every symbol given for them, so several copies (one per suspect) can sit side by side in one model.
 * References to anything it does not define (a shared count) are left as they are. Pure data in, data out.
 */
export function scoped<L>(prefix: string, parts: CalcTree<L>[], chain: Chain<L>): { parts: CalcTree<L>[]; chain: Chain<L> } {
  const own = new Set<string>()
  for (const p of parts) {
    own.add(p.id)
    namedSteps(p, own)
  }
  namedSteps(chain, own)
  const name = (id: string) => (own.has(id) ? `${prefix}${id}` : id)
  const walk = (x: unknown): unknown => {
    if (Array.isArray(x)) return x.map(walk)
    if (!x || typeof x !== 'object') return x
    return Object.fromEntries(
      Object.entries(x).map(([k, v]) => {
        if ((k === 'ref' || k === 'id') && typeof v === 'string') return [k, name(v)]
        if (k === 'symbols' && v && typeof v === 'object') return [k, Object.fromEntries(Object.entries(v).map(([s, t]) => [name(s), t]))]
        // A vector is data with ids of its own.
        if (k === 'over') return [k, v]
        return [k, walk(v)]
      }),
    )
  }
  return { parts: parts.map((p) => walk(p) as CalcTree<L>), chain: walk(chain) as Chain<L> }
}
