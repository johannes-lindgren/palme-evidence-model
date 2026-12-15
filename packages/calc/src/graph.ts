import { toLatex, type Expr } from './formula'
import { OPERATORS, type Combine } from './operators'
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
export type GraphOp = Combine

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
   * Switched off: the node becomes the identity of the product it goes into, its value 1, whatever its own
   * inputs give. They are still worked out, so the switched-off node can still be shown and opened.
   */
  off?: boolean
  /** Its symbol in a formula of the node it goes into (p, F, W); else a, b, c, … by its place. */
  symbol?: string
}

export interface GraphResult<L> {
  node: GraphNode<L>
  value: number
  inputs: GraphResult<L>[]
}

/** Applies an operator to its inputs' values: the one definition in operators.ts. */
export function applyOp(op: GraphOp, xs: number[]): number {
  return OPERATORS[op].apply(xs)
}

/** Works out every node from its inputs. A leaf must have a value; an operation must have inputs it can take. */
export function evaluateGraph<L>(node: GraphNode<L>, refs?: RefLookup): GraphResult<L> {
  if (!node.op) {
    if (node.inputs?.length) throw new Error(`Node "${node.id}" has inputs but no operation`)
    if (node.ref !== undefined && node.value !== undefined) throw new Error(`Leaf "${node.id}" has both a value and a reference`)
    if (node.ref !== undefined && !refs) throw new Error(`Leaf "${node.id}" refers to "${node.ref}", but no calculations were given`)
    const value = node.ref !== undefined ? refs!(node.ref).value : node.value
    if (value === undefined) throw new Error(`Leaf "${node.id}" has no value`)
    return { node, value: node.off ? 1 : value, inputs: [] }
  }
  if (node.value !== undefined || node.ref !== undefined) throw new Error(`Node "${node.id}" is worked out (${node.op}) but also has a value`)
  const inputs = (node.inputs ?? []).map((x) => evaluateGraph(x, refs))
  if (!OPERATORS[node.op].takes(inputs.length)) throw new Error(`Node "${node.id}": ${node.op} cannot take ${inputs.length} inputs`)
  for (const x of inputs) if (x.node.off && node.op !== 'product') throw new Error(`Node "${x.node.id}" is switched off, but goes into ${node.op}, not a product`)
  return {
    node,
    value: node.off
      ? 1
      : applyOp(
          node.op,
          inputs.map((x) => x.value),
        ),
    inputs,
  }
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
  return OPERATORS[op].expr(xs)
}

/**
 * A graph node's formula: its operator over its inputs. An input drawn as its own operation beside it (not folded,
 * no symbol of its own) is written out in it, as it is drawn; any other input is a variable with its symbol, title
 * and value.
 */
export function graphExpr<L>(r: GraphResult<L>): Expr {
  const vars: Expr[] = r.inputs.map((x, n) =>
    x.node.op && !x.node.fold && !x.node.symbol ? graphExpr(x) : { kind: 'var', source: 'ref', id: x.node.id, value: x.value, symbol: x.node.symbol ?? String.fromCharCode(97 + n), title: x.node.title },
  )
  return opExpr(r.node.op!, vars)
}

/** An operation written with the given symbols, as every drawing of it writes it: for the legend. */
export function opLatex(op: GraphOp, symbols: string[]): string {
  return toLatex(opExpr(op, symbols.map((symbol) => ({ kind: 'var', source: 'ref', id: symbol, value: NaN, symbol }))), { variable: (v) => v.symbol! })
}
