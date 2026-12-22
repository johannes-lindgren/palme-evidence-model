import { formulaOf, symbolsFor, variablesOf, varKey, type Cut, type Expr, type Var } from './formula'
import { resultOf, type Result } from './result'
import type { CalcTree, ChainResult, Unit, Vector } from './types'

/**
 * A calculation, worked out and resolved into boxes: plain data, ready to draw as boxes or as formulas, with no
 * labels to translate and nothing left to work out. Both drawings read only this, so they split in the same places.
 *
 * One box per named value. A value is named when it has an id or a title of its own: a tree, a calculation of its own
 * (a branch with an id or a title), a named step (with an id), or a step that is a piece of evidence (it can be switched
 * off). A box covers its named value and every unnamed operation under it; its inputs are the nearest named values under
 * it, and the parameters and data it reads. Name a part, and it becomes a box of its own.
 */
export interface Resolved<L = unknown> {
  /** The box the calculation comes out of. */
  root: string
  boxes: Record<string, ResolvedBox>
  /** The data lists the boxes read (what each witness said), by id: data, as given. */
  vectors: Record<string, Vector<L>>
}

export interface ResolvedBox {
  id: string
  title?: string
  description?: string
  /** Its own symbol in formulas, when it has one (LaTeX). */
  symbol?: string
  /** Its value, or why it has none. */
  value: Result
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
  /** Another calculation of its own, used here (a tree, or a named step of one): drawn where it is used, folded unless the view opens it. */
  reused?: boolean
  /** The piece of evidence it is, when it is one: it can be switched off. */
  evidence?: string
  /** A switched-off piece of evidence: it counts as nothing. */
  off?: boolean
}

/**
 * A box's chip. A plain value has none. One standard operation on its inputs shows that operator (×, Σ, the share,
 * the average, E[Beta]); the average and E[Beta] stay themselves whatever they average, never written out as a sum
 * over n. Anything else is a formula of its own, not a standard operator: its chip is a plain f, and its formula says
 * what it does.
 */
export type Chip = { kind: 'value' } | { kind: 'op'; op: Op } | { kind: 'fn' }

export type Op = 'sum' | 'product' | 'divide' | 'share' | 'average' | 'beta' | 'normal' | 'min' | 'max' | 'square' | 'sqrt' | 'oneMinus' | 'power'

const isLeaf = (x: Expr) => x.kind === 'var' || x.kind === 'num' || x.kind === 'const' || x.kind === 'each'

/** The chip for an expression: see Chip. */
export function chipOf(e: Expr): Chip {
  const op = (o: Op): Chip => ({ kind: 'op', op: o })
  const fn: Chip = { kind: 'fn' }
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
    case 'pow':
      return isLeaf(e.x) && isLeaf(e.exp) ? op('power') : fn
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
      case 'pow':
        return { ...x, x: go(x.x), exp: go(x.exp) }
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
      case 'tuple':
        return { ...x, items: x.items.map(go) }
      case 'pick':
      case 'norm':
        return { ...x, of: go(x.of) }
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
    else if (x.kind === 'pow') [x.x, x.exp].forEach(walk)
    else if (x.kind === 'oneMinus' || x.kind === 'square' || x.kind === 'sqrt') walk(x.x)
    else if (x.kind === 'frac') [...x.num, ...x.den].forEach(walk)
    else if (x.kind === 'sum') x.terms.forEach((t) => walk(t.x))
    else if (x.kind === 'betaMean') [x.x, x.n].forEach(walk)
    else if (x.kind === 'tuple') x.items.forEach(walk)
    else if (x.kind === 'pick' || x.kind === 'norm') walk(x.of)
  }
  walk(e)
}

/** The branch is written in the chain (a branch of one of its steps, at any depth), not another calculation it uses. */
const partOf = (c: ChainResult<unknown>, b: ChainResult<unknown>): boolean => c.steps.some((s) => (s.branches ?? []).some((x) => x === b || partOf(x, b)) || (!!s.inner && (s.inner === b || partOf(s.inner, b))))

/**
 * Resolves a worked-out calculation into boxes (see Resolved). label writes a title or a description out (a
 * translated text, with its placeholders filled). The root box's id is the chain's id, or `rootId`.
 */
export function resolve<L>(r: ChainResult<L>, label: (l: L) => string, rootId = r.chain.id ?? 'root'): Resolved<L> {
  const boxes: Record<string, ResolvedBox> = {}
  const seen = new Map<object, string>()
  const vectors = new Map<string, Vector<unknown>>()
  const text = label as (l: unknown) => string
  const asVar = (id: string): Var => {
    const b = boxes[id]
    return { kind: 'var', source: 'ref', id, value: b.value, unit: b.unit, symbol: b.symbol, title: b.title }
  }

  /** The chain is named: it has an id or a title, or it ends in a piece of evidence. */
  const titled = (c: ChainResult<unknown>) => c.chain.title !== undefined && text(c.chain.title) !== ''
  const visit = (id: string, c: ChainResult<unknown>, symbol?: string, reused = false) => {
    if (boxes[id]) return
    let n = 0
    /** A part's box id: its own id, else the one it was given where first met, else the next under this box. */
    const child = (part: object, own: string | undefined) => {
      const id_ = own ?? seen.get(part) ?? `${id}.${++n}`
      seen.set(part, id_)
      return id_
    }
    const last = c.steps.at(-1)
    // Taken before its parts, so a calculation reached twice is one box.
    const box: ResolvedBox = {
      id,
      title: c.chain.title !== undefined ? text(c.chain.title) : undefined,
      description: c.chain.description !== undefined ? text(c.chain.description) : undefined,
      symbol: symbol ?? (c.chain as CalcTree<unknown>).symbol,
      value: resultOf(c),
      unit: c.unit,
      expr: { kind: 'num', value: NaN },
      inputs: [],
      symbols: {},
      chip: { kind: 'value' },
      ...(reused && { reused: true }),
      ...(last?.step.evidence && { evidence: last.step.evidence }),
      ...(last?.off && { off: true }),
    }
    boxes[id] = box
    const cut: Cut = {
      chain: (b) => {
        const end = b.steps.at(-1)?.step
        if (b.chain.id === undefined && !titled(b)) {
          // An untitled branch that is one piece of evidence: the evidence's box.
          if (!end?.evidence) return undefined
          const sid = child(b, end.id)
          visit(sid, { ...b, chain: { ...b.chain, id: sid, title: end.title, description: end.line } }, c.chain.symbols?.[sid])
          return asVar(sid)
        }
        const bid = child(b, b.chain.id)
        visit(bid, b, undefined, !partOf(c, b))
        return asVar(bid)
      },
      step: (s, upTo) => {
        if (s.step.id === undefined && !s.step.evidence) return undefined
        const sid = child(s, s.step.id)
        visit(sid, { ...upTo, chain: { ...upTo.chain, id: sid, title: s.step.title, description: s.step.line } }, c.chain.symbols?.[sid])
        return asVar(sid)
      },
      ref: (rid, res) => visit(rid, res, undefined, true),
    }
    const raw = formulaOf(c, undefined, cut)
    vectorsIn(raw, vectors)
    const vars = variablesOf(raw)
    const symbols = symbolsFor(vars, c.chain.symbols)
    box.inputs = vars.map(varKey)
    box.symbols = Object.fromEntries(symbols)
    box.expr = written(raw, text)
    box.chip = chipOf(raw)
  }

  visit(rootId, r as ChainResult<unknown>)
  return { root: rootId, boxes, vectors: Object.fromEntries(vectors) as Record<string, Vector<L>> }
}

/**
 * Every parameter a box depends on: its own, and those of every box it takes in, all the way up (through the
 * calculations it uses). In the order they are first met.
 */
export function paramsOf(res: Resolved<unknown>, id: string, seen = new Set<string>(), into = new Set<string>()): string[] {
  const box = res.boxes[id]
  if (!box || seen.has(id)) return [...into]
  seen.add(id)
  for (const k of box.inputs) {
    if (k.startsWith('input:')) into.add(k.slice(6))
    else if (k.startsWith('ref:')) paramsOf(res, k.slice(4), seen, into)
    // A list of data whose entries are parameters: each can be changed.
    else if (k.startsWith('vector:')) for (const e of res.vectors[k.slice(7)]?.entries ?? []) if (e.input !== undefined) into.add(e.input)
  }
  return [...into]
}
