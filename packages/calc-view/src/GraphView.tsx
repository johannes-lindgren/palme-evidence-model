import type { ReactNode } from 'react'
import { Box, Tooltip } from '@mui/material'
import { failed, type CalcError, type GraphOp, type GraphResult } from '@repo/calc'
import type { Block } from './CalcView'
import { offStyle } from './CalcView'
import { GraphFormula } from './GraphFormula'
import { named, NodeTree, passedOn, type CardControls, type GraphFolds, type ViewNode } from './view-node'

export { useGraphFolds, type GraphFolds } from './view-node'
/** What drawing a graph needs from the app. */
export interface GraphViewContext<L> {
  label: (l: L) => string
  /** A node's value as written under it. `into` is the node it goes into, e.g. a factor into Π reads "33× likelier". */
  format: (r: GraphResult<L>, into?: GraphResult<L>) => string
  /** Written instead of a node's value where its error came in from another box (see ViewContext). Defaults to what format writes. */
  passedOn?: (e: CalcError) => string
  /** The chip on an operation's card: Σ, Π, normalise. */
  chip: (op: GraphOp) => ReactNode
  /** The operation in words ("Multiplied"), as the title of its card inside a folded node that names it already. */
  opName?: (op: GraphOp) => string
  /** The operator's name, shown when hovering its chip (Product, Sum, Normalisation). */
  opTitle?: (op: GraphOp) => string
  /**
   * The app's own card for a node that names one (node.view). Its value is still the graph's. `scope` goes before
   * every key the card gives its boxes: empty, except where the same node is drawn a second time (see graphNode).
   */
  custom?: (r: GraphResult<L>, into: GraphResult<L>, scope: string) => ViewNode | undefined
  toggleLabel?: (open: boolean) => string
  /** Which folded nodes are open, kept by the caller (useGraphFolds), so a fork widens the branch that opens. */
  folds?: GraphFolds
  /** A node's own controls (its on/off switch; the pencil that opens it, or for evidence the evidence); the box places them. */
  controls?: (r: GraphResult<L>) => CardControls | undefined
  /** Offer formulas on folded nodes (default). false: boxes only, with no boxes/formula switch. */
  formulas?: boolean
  /** The labels of the boxes/formula switch: displayLabel(true) shows it as boxes, displayLabel(false) as a formula. */
  displayLabel?: (formula: boolean) => string
  /** The word above a formula's symbols ("where"). */
  formulaWhere?: string
  /** The tooltip of a symbol in a formula: it is the link to the box it stands for. */
  refLabel?: string
  /**
   * The calculation a leaf names (node.ref), as a node, with `key` for its boxes. A leaf that names a calculation is
   * drawn as that calculation, under the leaf's own name: its inputs above it, closed at first. So no box ends an
   * arrow while there is more above it; only a value that is given (a parameter, data, a fixed number) does.
   */
  calc?: (ref: string, key: string) => ViewNode | undefined
}

/** A switched-off node stays in place, greyed: it counts as ×1. Its switch stays clear, so it can be turned back on. */
const offSx = (r: GraphResult<unknown>) => (r.node.off ? offStyle : {})

/** A node's value as written on its arrow; an error that came from a box above it only as one. */
const outOf = <L,>(r: GraphResult<L>, ctx: GraphViewContext<L>, inputs: ViewNode[], into?: GraphResult<L>): string =>
  !r.ok && ctx.passedOn && passedOn({ inputs }) ? ctx.passedOn(r.error) : ctx.format(r, into)

/**
 * A graph as nodes for the one drawing (view-node.tsx): every node with its inputs, nothing that is not in the graph.
 * `into`: the node it goes into, for how its value is written.
 */
/** The keys of one drawing of a graph: those given so far, the scope of the boxes being drawn, and each node's key. */
interface Keys {
  scope: string
  /** The key of the box the node goes into. */
  into?: string
  seen: Set<string>
  of: Map<GraphResult<unknown>, string>
}

export function graphNode<L>(r: GraphResult<L>, ctx: GraphViewContext<L>, into?: GraphResult<L>, keys: Keys = { scope: '', seen: new Set(), of: new Map() }): ViewNode {
  const n = r.node
  // A box's key is its node's id. A node used in two places (a case's weight on top of the fraction and again in all
  // cases together) is drawn in both, the second time with keys under the box it goes into, so each drawing of it
  // folds, and is linked to, on its own.
  const scope = keys.seen.has(keys.scope + n.id) && keys.into !== undefined ? `${keys.into}/` : keys.scope
  const key = scope + n.id
  keys.seen.add(key)
  keys.of.set(r, key)
  const above: Keys = { ...keys, scope, into: key }
  const base = { key, out: ctx.format(r, into), error: failed(r), toggleLabel: ctx.toggleLabel, displayLabel: ctx.displayLabel }
  // The app's own node for it (a piece of evidence, with how it was worked out above it), its value the graph's.
  const own = into && n.view ? ctx.custom?.(r, into, scope) : undefined
  if (own) return { ...own, key, out: outOf(r, ctx, own.inputs, into), error: base.error }
  const title = n.title !== undefined ? ctx.label(n.title) : undefined
  const description = n.description !== undefined ? ctx.label(n.description) : undefined
  if (!n.op) {
    const card = { title, description, stacked: true, ...ctx.controls?.(r), sx: { flex: 1, ...offSx(r) } }
    // The calculation it names: the same node, named by the leaf (no card around it that would only pass its value on).
    const calc = n.ref !== undefined ? ctx.calc?.(n.ref, `${key}.calc`) : undefined
    if (!calc) return { ...base, card: { ...card, value: true }, inputs: [], folds: false, startOpen: true }
    return { ...named(calc, card, { folds: calc.inputs.length > 0, startOpen: false, toggleLabel: ctx.toggleLabel ?? calc.toggleLabel, displayLabel: ctx.displayLabel ?? calc.displayLabel }), key, out: outOf(r, ctx, calc.inputs, into), error: base.error }
  }
  const chip = ctx.opTitle ? (
    <Tooltip title={ctx.opTitle(n.op)} arrow>
      <Box component="span" sx={{ display: 'inline-flex', cursor: 'help' }}>{ctx.chip(n.op)}</Box>
    </Tooltip>
  ) : (
    ctx.chip(n.op)
  )
  const inputs = r.inputs.map((x) => graphNode(x, ctx, r, above))
  return {
    ...base,
    out: outOf(r, ctx, inputs, into),
    between: true,
    card: {
      title,
      description,
      corner: chip,
      ...ctx.controls?.(r),
      // In a fork the card may be narrow: its controls get a row of their own above the title.
      stacked: true,
      sx: offSx(r),
    },
    inputs,
    folds: true,
    startOpen: !n.fold,
    formula: ctx.formulas !== false ? <GraphFormula r={r} ctx={ctx} keyOf={(x) => keys.of.get(x) ?? x.node.id} /> : undefined,
  }
}

/** A graph drawn as one block: its root's card with everything above it, its value on the arrow below. */
export function graphBlock<L>(r: GraphResult<L>, ctx: GraphViewContext<L>): Block {
  if (!r.node.op) throw new Error(`graphBlock: "${r.node.id}" is a leaf, not an operation`)
  const root = graphNode(r, ctx)
  return { node: <NodeTree key={r.node.id} root={root} folds={ctx.folds} />, out: root.out, between: true, error: failed(r) }
}