import { toLatex, type Expr } from './formula'
import { isVectorOp, OPERATORS, VECTOR_OPERATORS, type Combine, type Entry, type VectorOp } from './operators'
import { all, andThen, checked, map, ok, resultOf, type Result } from './result'
import type { RefLookup } from './types'

/**
 * A calculation graph: every value is a node, and a node that is worked out names all of its inputs, so a view
 * drawn from it cannot leave one out. Folding a node hides its inputs behind its value; it never drops them.
 *
 * Unlike a chain (one running value through steps), a graph node combines several independent inputs at once, with
 * the same operators a chain's branches use (operators.ts): Σ, Π, a ratio, and a share of them all (normalising).
 * A graph has no operators of its own.
 *
 * L is the label type; this package never reads it.
 */
export type GraphOp = Combine | VectorOp

/** An operator's one definition, whichever table it is in: how many inputs it takes, its sign, its identity. */
export const operatorOf = (op: GraphOp) => (isVectorOp(op) ? VECTOR_OPERATORS[op] : OPERATORS[op])

export interface GraphNode<L> {
  id: string
  title?: L
  description?: L
  /** What the value is (probability, factor, weight); the view decides how to write it. */
  unit?: string
  /** Worked out from its inputs. Without it the node is a leaf. */
  op?: GraphOp
  inputs?: GraphNode<L>[]
  /** A leaf's value: given, or worked out somewhere the view can show (the app's own card, named by `view`). */
  value?: number
  /** A leaf that is another calculation's result, by id: its value is read from it when the graph is worked out. */
  ref?: string
  /** Drawn folded at first: its title and value, its inputs inside. */
  fold?: boolean
  /** The app's own card for this node (e.g. a piece of evidence with its sources). */
  view?: string
  /**
   * Switched off: the node counts as the identity of the operator it goes into (1 in a product, 0 in a sum),
   * whatever it gives. It is still worked out, with its own value, so it can still be shown and opened.
   */
  off?: boolean
  /** In a vector, the name of its entry (its case); else its id. */
  key?: string
  /** select: the entries it picks out, by name; more than one are added up. */
  pick?: string[]
  /** Its symbol in a formula of the node it goes into (p, F, W); else a, b, c, … by its place. */
  symbol?: string
}

/** A node worked out: its value, or why it has none, and its inputs worked out. */
export type GraphResult<L> = {
  node: GraphNode<L>
  inputs: GraphResult<L>[]
  /** A vector's entries, each named by its case (vector and normalise); its value is their sum. None when it has no value. */
  entries?: Entry[]
} & Result

/** Applies an operator to its inputs' values: the one definition in operators.ts. */
export function applyOp(op: Combine, xs: number[]): Result {
  return OPERATORS[op].apply(xs)
}

/**
 * Works out every node from its inputs: to its value, or to why it has none. An error goes on only to the nodes it
 * goes into. A graph that is built wrong (a leaf with no value, an operation with inputs it cannot take) is thrown.
 * A switched-off node gives the identity of the operator it goes into, at its place (`identity`, from its parent):
 * its own inputs are still worked out, so it can still be shown and opened.
 */
export function evaluateGraph<L>(node: GraphNode<L>, refs?: RefLookup, identity?: number): GraphResult<L> {
  if (node.off && identity === undefined) throw new Error(`Node "${node.id}" is switched off, but what it goes into has no identity at its place`)
  if (!node.op) {
    if (node.inputs?.length) throw new Error(`Node "${node.id}" has inputs but no operation`)
    if (node.ref !== undefined && node.value !== undefined) throw new Error(`Leaf "${node.id}" has both a value and a reference`)
    if (node.ref !== undefined && !refs) throw new Error(`Leaf "${node.id}" refers to "${node.ref}", but no calculations were given`)
    if (node.ref === undefined && node.value === undefined) throw new Error(`Leaf "${node.id}" has no value`)
    const value = node.ref !== undefined ? resultOf(refs!(node.ref)) : checked(ok(node.value!), node.unit)
    return { node, ...(node.off ? ok(identity!) : value), inputs: [] }
  }
  if (node.value !== undefined || node.ref !== undefined) throw new Error(`Node "${node.id}" is worked out (${node.op}) but also has a value`)
  const op = node.op
  const inputs = (node.inputs ?? []).map((x, n) => evaluateGraph(x, refs, operatorOf(op).identity(n)))
  if (!operatorOf(op).takes(inputs.length)) throw new Error(`Node "${node.id}": ${op} cannot take ${inputs.length} inputs`)
  if (isVectorOp(op)) {
    if (op === 'select' && inputs[0].ok && !inputs[0].entries) throw new Error(`Node "${node.id}": select needs a vector`)
    // A number goes in as one entry, named by its case.
    const xs = all(inputs.map((x) => map(x, (value): Entry[] => x.entries ?? [{ key: x.node.key ?? x.node.id, value }])))
    const entries = andThen(xs, (v) => VECTOR_OPERATORS[op].apply(v, node.pick))
    const value = checked(map(entries, (es) => es.reduce((a, x) => a + x.value, 0)), node.unit)
    return { node, ...(node.off ? ok(identity!) : value), inputs, ...(op !== 'select' && value.ok && entries.ok && { entries: entries.value }) }
  }
  const value = checked(andThen(all<number>(inputs), (xs) => applyOp(op, xs)), node.unit)
  return { node, ...(node.off ? ok(identity!) : value), inputs }
}

/** Whether the input at a place of a node can be switched off: the node's operator has an identity there. */
export const canSwitch = (op: GraphOp | undefined, place: number) => op !== undefined && operatorOf(op).identity(place) !== undefined

/**
 * The nodes that can be switched off, over graphs that share nodes (by id): a node used in several places is one
 * node with one switch, so it has one only when every operator it goes into, in every graph, has an identity there.
 */
export function switchableIn<L>(roots: GraphNode<L>[]): Set<string> {
  const can = new Map<string, boolean>()
  const walk = (n: GraphNode<L>) =>
    (n.inputs ?? []).forEach((x, place) => {
      can.set(x.id, (can.get(x.id) ?? true) && canSwitch(n.op, place))
      walk(x)
    })
  roots.forEach(walk)
  return new Set([...can].filter(([, ok]) => ok).map(([id]) => id))
}

/** Every node of an evaluated graph, the root first. */
export function graphNodes<L>(r: GraphResult<L>): GraphResult<L>[] {
  return [r, ...r.inputs.flatMap(graphNodes)]
}

/** A node by id in an evaluated graph. */
export function findNode<L>(r: GraphResult<L>, id: string): GraphResult<L> | undefined {
  return graphNodes(r).find((x) => x.node.id === id)
}

/** An operator over its inputs as an expression of the formula AST: the one definition in operators.ts. */
export function opExpr(op: GraphOp, xs: Expr[]): Expr {
  return isVectorOp(op) ? VECTOR_OPERATORS[op].expr(xs) : OPERATORS[op].expr(xs)
}

/** Whether an input is written out in the formula of the node it goes into, rather than named by a symbol. */
const writtenOut = (x: GraphResult<unknown>) => !!x.node.op && !x.node.fold && !x.node.symbol
/** An input's symbol: its own, else a, b, c by its place. */
const symbolAt = (x: GraphResult<unknown>, n: number) => x.node.symbol ?? String.fromCharCode(97 + n)

/** What a node's formula (graphExpr) names by a symbol, in order: for the list under it. `into`: the node it goes into. */
export function graphSymbols<L>(r: GraphResult<L>): { symbol: string; input: GraphResult<L>; into: GraphResult<L> }[] {
  return r.inputs.flatMap((x, n) => (writtenOut(x) ? graphSymbols(x) : [{ symbol: symbolAt(x, n), input: x, into: r }]))
}

/**
 * A graph node's formula: its operator over its inputs. An input drawn as its own operation beside it (not folded,
 * no symbol of its own) is written out in it, as it is drawn; any other input is a variable with its symbol, title
 * and value.
 */
export function graphExpr<L>(r: GraphResult<L>): Expr {
  const vars: Expr[] = r.inputs.map((x, n) =>
    writtenOut(x) ? graphExpr(x) : { kind: 'var', source: 'ref', id: x.node.id, value: resultOf(x), symbol: symbolAt(x, n), title: x.node.title },
  )
  return opExpr(r.node.op!, vars)
}

/** An operation written with the given symbols, as every drawing of it writes it: for the legend. */
export function opLatex(op: GraphOp, symbols: string[]): string {
  return toLatex(opExpr(op, symbols.map((symbol) => ({ kind: 'var', source: 'ref', id: symbol, symbol }))), { variable: (v) => v.symbol! })
}
