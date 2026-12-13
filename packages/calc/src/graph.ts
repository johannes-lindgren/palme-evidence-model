/**
 * A calculation graph: every value is a node, and a node that is worked out names all of its inputs, so a view
 * drawn from it cannot leave one out. Folding a node hides its inputs behind its value; it never drops them.
 *
 * Unlike a chain (one running value through steps), a graph node combines several independent inputs at once:
 * Σ adds them, Π multiplies them, a ratio divides the first by the second, and normalise gives one case's part
 * of all cases (Bayes' rule).
 *
 * L is the label type; this package never reads it.
 */

/**
 * - sum: Σ of the inputs.
 * - product: Π of the inputs.
 * - ratio: the first input divided by the second (exactly two inputs).
 * - normalise: the product of every input but the last (this case's weight w), divided by that plus the last
 *   (everyone else's weight W): w / (w + W). Every case's result then adds up to 1.
 */
export type GraphOp = 'sum' | 'product' | 'ratio' | 'normalise'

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
  /** Drawn folded at first: its title and value, its inputs inside. */
  fold?: boolean
  /** The app's own card for this node (e.g. a piece of evidence with its sources). */
  view?: string
  /**
   * Switched off: the node becomes the identity of the product it goes into, its value 1, whatever its own
   * inputs give. They are still worked out, so the switched-off node can still be shown and opened.
   */
  off?: boolean
}

export interface GraphResult<L> {
  node: GraphNode<L>
  value: number
  inputs: GraphResult<L>[]
}

const OP_INPUTS: Record<GraphOp, (n: number) => boolean> = {
  sum: (n) => n >= 1,
  product: (n) => n >= 1,
  ratio: (n) => n === 2,
  normalise: (n) => n >= 2,
}

/** Applies an operation to its inputs' values. */
export function applyOp(op: GraphOp, xs: number[]): number {
  switch (op) {
    case 'sum':
      return xs.reduce((a, x) => a + x, 0)
    case 'product':
      return xs.reduce((a, x) => a * x, 1)
    case 'ratio':
      return xs[0] / xs[1]
    case 'normalise': {
      const w = xs.slice(0, -1).reduce((a, x) => a * x, 1)
      const rest = xs[xs.length - 1]
      return w === 0 ? 0 : w / (w + rest)
    }
  }
}

/** Works out every node from its inputs. A leaf must have a value; an operation must have inputs it can take. */
export function evaluateGraph<L>(node: GraphNode<L>): GraphResult<L> {
  if (!node.op) {
    if (node.inputs?.length) throw new Error(`Node "${node.id}" has inputs but no operation`)
    if (node.value === undefined) throw new Error(`Leaf "${node.id}" has no value`)
    return { node, value: node.off ? 1 : node.value, inputs: [] }
  }
  if (node.value !== undefined) throw new Error(`Node "${node.id}" is worked out (${node.op}) but also has a value`)
  const inputs = (node.inputs ?? []).map((x) => evaluateGraph(x))
  if (!OP_INPUTS[node.op](inputs.length)) throw new Error(`Node "${node.id}": ${node.op} cannot take ${inputs.length} inputs`)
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
