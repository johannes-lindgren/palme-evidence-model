import { formulaOf, symbolsFor, variablesOf, varKey, type Cut, type Expr, type Var } from './formula'
import type { CalcTree, ChainResult, Unit, Vector } from './types'

/**
 * A calculation, worked out and resolved into boxes: plain data, ready to draw as boxes or as formulas, with no
 * labels to translate and nothing left to work out. Both drawings read only this, so they split in the same places.
 *
 * One box per named value. A value is named when it has an id: a tree, a calculation of its own (a branch with an
 * id), or a named step. A box covers its named value and every unnamed operation under it; its inputs are the
 * nearest named values under it, and the parameters and data it reads. Name a part, and it becomes a box of its own.
 */
export interface Resolved {
  /** The box the calculation comes out of. */
  root: string
  boxes: Record<string, ResolvedBox>
  /** The data lists the boxes read (what each witness said), by id, with their labels written out. */
  vectors: Record<string, Vector<string>>
}

export interface ResolvedBox {
  id: string
  title?: string
  description?: string
  /** Its own symbol in formulas, when it has one (LaTeX). */
  symbol?: string
  value: number
  unit: Unit
  /**
   * Its expression, over its inputs: a parameter or a data list as itself, another box as a variable with that
   * box's id (source 'ref'). A variable's title is written out; a data list is in `vectors`.
   */
  expr: Expr
  /** Its inputs, each once, in the order the expression reads them: keys as varKey gives them (input:x, ref:box, vector:v). */
  inputs: string[]
  /** The symbol each input has in this box's formula, by key. */
  symbols: Record<string, string>
  /** What its chip shows. */
  chip: Chip
  /** A switched-off piece of evidence: it counts as nothing. */
  off?: boolean
}

/**
 * A box's chip. A plain value has none. One standard operation on its inputs shows that operator (×, Σ, the share,
 * the average, E[Beta]); the average and E[Beta] stay themselves whatever they average, never written out as a sum
 * over n. Anything else is a function of its inputs, f(a, b, c), named by the box's own symbol when it has one.
 */
export type Chip =
  | { kind: 'value' }
  | { kind: 'op'; op: Op }
  | { kind: 'fn'; name: string; args: string[] }

export type Op = 'sum' | 'product' | 'divide' | 'share' | 'average' | 'beta' | 'normal' | 'min' | 'max' | 'square' | 'sqrt' | 'oneMinus'

const isLeaf = (x: Expr) => x.kind === 'var' || x.kind === 'num' || x.kind === 'const' || x.kind === 'each'

/** The chip for an expression: see Chip. */
export function chipOf(e: Expr, name: string, args: string[]): Chip {
  const op = (o: Op): Chip => ({ kind: 'op', op: o })
  const fn: Chip = { kind: 'fn', name, args }
  if (isLeaf(e)) return { kind: 'value' }
  switch (e.kind) {
    case 'avg':
      return op('average')
    case 'betaMean':
      return op('beta')
    case 'normal':
      return [e.x, e.centre, e.sd].every(isLeaf) ? op('normal') : fn
    case 'minmax':
      return isLeaf(e.a) && isLeaf(e.b) ? op(e.fn) : fn
    case 'square':
    case 'sqrt':
    case 'oneMinus':
      return isLeaf(e.x) ? op(e.kind) : fn
    case 'sum':
      return e.terms.every((t) => isLeaf(t.x)) ? op('sum') : fn
    case 'frac': {
      // The share: x₁ over the sum of them all, x₁ among them.
      const all = e.den.length === 1 && e.den[0].kind === 'sum' ? e.den[0] : undefined
      if (all && e.num.length === 1 && all.terms.every((t) => isLeaf(t.x) && !t.minus) && all.terms[0].x === e.num[0]) return op('share')
      if (![...e.num, ...e.den].every(isLeaf)) return fn
      return e.den.length === 0 ? op('product') : op('divide')
    }
    default:
      return fn
  }
}

/** A variable's title written out, and a data list's left to `vectors`: plain data all through. */
function written(e: Expr, label: (l: unknown) => string): Expr {
  const go = (x: Expr): Expr => {
    switch (x.kind) {
      case 'var': {
        const { vector: _vector, ...rest } = x
        return { ...rest, ...(x.title !== undefined && { title: label(x.title) }) }
      }
      case 'each':
        return { ...x, of: go(x.of) as Var }
      case 'avg':
        return { ...x, of: go(x.of) as Var, body: x.body && go(x.body) }
      case 'normal':
        return { ...x, x: go(x.x), centre: go(x.centre), sd: go(x.sd) }
      case 'minmax':
        return { ...x, a: go(x.a), b: go(x.b) }
      case 'oneMinus':
      case 'square':
      case 'sqrt':
        return { ...x, x: go(x.x) }
      case 'frac':
        return { ...x, num: x.num.map(go), den: x.den.map(go) }
      case 'sum':
        return { ...x, terms: x.terms.map((t) => ({ ...t, x: go(t.x) })) }
      case 'betaMean':
        return { ...x, x: go(x.x), n: go(x.n) }
      default:
        return x
    }
  }
  return go(e)
}

function vectorsIn(e: Expr, into: Map<string, Vector<unknown>>) {
  const walk = (x: Expr) => {
    if (x.kind === 'var' && x.vector) into.set(x.id, x.vector)
    else if (x.kind === 'each') walk(x.of)
    else if (x.kind === 'avg') [x.of, ...(x.body ? [x.body] : [])].forEach(walk)
    else if (x.kind === 'normal') [x.x, x.centre, x.sd].forEach(walk)
    else if (x.kind === 'minmax') [x.a, x.b].forEach(walk)
    else if (x.kind === 'oneMinus' || x.kind === 'square' || x.kind === 'sqrt') walk(x.x)
    else if (x.kind === 'frac') [...x.num, ...x.den].forEach(walk)
    else if (x.kind === 'sum') x.terms.forEach((t) => walk(t.x))
    else if (x.kind === 'betaMean') [x.x, x.n].forEach(walk)
  }
  walk(e)
}

/**
 * Resolves a worked-out calculation into boxes (see Resolved). label writes a title or a description out (a
 * translated text, with its placeholders filled). The root box's id is the chain's id, or `rootId`.
 */
export function resolve<L>(r: ChainResult<L>, label: (l: L) => string, rootId = r.chain.id ?? 'root'): Resolved {
  const boxes: Record<string, ResolvedBox> = {}
  const vectors = new Map<string, Vector<unknown>>()
  const text = label as (l: unknown) => string
  const asVar = (id: string): Var => {
    const b = boxes[id]
    return { kind: 'var', source: 'ref', id, value: b.value, unit: b.unit, symbol: b.symbol, title: b.title }
  }

  const visit = (id: string, c: ChainResult<unknown>, symbol?: string) => {
    if (boxes[id]) return
    // Taken before its parts, so a calculation reached twice is one box.
    const box: ResolvedBox = {
      id,
      title: c.chain.title !== undefined ? text(c.chain.title) : undefined,
      description: c.chain.description !== undefined ? text(c.chain.description) : undefined,
      symbol: symbol ?? (c.chain as CalcTree<unknown>).symbol,
      value: c.value,
      unit: c.unit,
      expr: { kind: 'num', value: NaN },
      inputs: [],
      symbols: {},
      chip: { kind: 'value' },
      ...(c.steps.at(-1)?.off && { off: true }),
    }
    boxes[id] = box
    const cut: Cut = {
      chain: (b) => {
        if (b.chain.id === undefined) return undefined
        visit(b.chain.id, b)
        return asVar(b.chain.id)
      },
      step: (s, upTo) => {
        const sid = s.step.id
        if (sid === undefined) return undefined
        visit(sid, { ...upTo, chain: { ...upTo.chain, id: sid, title: s.step.title, description: undefined } }, c.chain.symbols?.[sid])
        return asVar(sid)
      },
      ref: (rid, res) => visit(rid, res),
    }
    const raw = formulaOf(c, undefined, cut)
    vectorsIn(raw, vectors)
    const vars = variablesOf(raw)
    const symbols = symbolsFor(vars, c.chain.symbols)
    box.inputs = vars.map(varKey)
    box.symbols = Object.fromEntries(symbols)
    box.expr = written(raw, text)
    box.chip = chipOf(raw, box.symbol ?? 'f', box.inputs.map((k) => box.symbols[k]))
  }

  visit(rootId, r as ChainResult<unknown>)
  const plainVectors = Object.fromEntries(
    [...vectors].map(([id, v]) => [
      id,
      {
        ...v,
        title: text(v.title),
        entries: v.entries.map((e) => ({ ...e, ...(e.label !== undefined && { label: text(e.label) }) })),
        ...(v.key && { key: { ...v.key, title: text(v.key.title) } }),
      } as Vector<string>,
    ]),
  )
  return { root: rootId, boxes, vectors: plainVectors }
}
