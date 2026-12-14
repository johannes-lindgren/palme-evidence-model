import { useState, type ReactNode } from 'react'
import { Box, Tooltip } from '@mui/material'
import type { GraphOp, GraphResult } from '@repo/calc'
import type { Block } from './CalcView'
import { Column } from './CalcView'
import { DisplayToggle } from './DisplayToggle'
import { Fork } from './Fork'
import { GraphFormula } from './GraphFormula'
import { TreeNode } from './node'

/** What drawing a graph needs from the app. */
export interface GraphViewContext<L> {
  label: (l: L) => string
  /** A node's value as written under it. `into` is the node it goes into, e.g. a factor into Π reads "33× likelier". */
  format: (r: GraphResult<L>, into?: GraphResult<L>) => string
  /** The chip on an operation's card: Σ, Π, normalise. */
  chip: (op: GraphOp) => ReactNode
  /** The operation in words ("Multiplied"), as the title of its card inside a folded node that names it already. */
  opName?: (op: GraphOp) => string
  /** The operator's name, shown when hovering its chip (Product, Sum, Normalisation). */
  opTitle?: (op: GraphOp) => string
  /** The app's own card for a node that names one (node.view). Its value is still the graph's. */
  custom?: (r: GraphResult<L>, into: GraphResult<L>) => ReactNode | undefined
  toggleLabel?: (open: boolean) => string
  /** Which folded nodes are open, kept by the caller (useGraphFolds), so a fork widens the branch that opens. */
  folds?: GraphFolds
  /** A button in a node's top left corner, e.g. a switch that turns it off (node.off). */
  actions?: (r: GraphResult<L>) => ReactNode
  /** Switches in a node's top right corner, beside its fold chevron (e.g. on/off); shown on hover or focus. */
  switches?: (r: GraphResult<L>) => ReactNode
  /** Offer formulas on folded nodes (default). false: boxes only, with no boxes/formula switch. */
  formulas?: boolean
  /** The labels of the boxes/formula switch: displayLabel(true) shows it as boxes, displayLabel(false) as a formula. */
  displayLabel?: (formula: boolean) => string
  /** The word above a formula's symbols ("where"). */
  formulaWhere?: string
}

/** A switched-off node stays in place, greyed: it counts as ×1. Its switch stays clear, so it can be turned back on. */
const offSx = (r: GraphResult<unknown>) => (r.node.off ? { '& > :not(.node-actions)': { opacity: 0.45, filter: 'grayscale(1)' } } : {})

/** Which folded nodes of a graph are open. */
export interface GraphFolds {
  isOpen: (id: string) => boolean
  toggle: (id: string, open: boolean) => void
}

/** Keeps which folded nodes are open; give it to the view as ctx.folds. */
export function useGraphFolds(): GraphFolds {
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set())
  return {
    isOpen: (id) => open.has(id),
    toggle: (id, x) =>
      setOpen((s) => {
        const n = new Set(s)
        if (x) n.add(id)
        else n.delete(id)
        return n
      }),
  }
}

/** How many branch widths a node takes in a fork: a card one, an open operation the sum of its inputs'. */
export function graphWidth<L>(r: GraphResult<L>, ctx: GraphViewContext<L>, into?: GraphResult<L>): number {
  if (!r.node.op || (r.node.fold && !ctx.folds?.isOpen(r.node.id)) || (r.node.view && into && ctx.custom?.(r, into))) return 1
  return r.inputs.reduce((a, x) => a + graphWidth(x, ctx, r), 0)
}

/**
 * An operation drawn from the graph: every input side by side, each with its value on its arrow, joined in the
 * operation's card; its own value goes on the arrow below. Nothing is drawn that is not in the graph, and nothing
 * in the graph is left out: a folded input still shows its value. `titled` false leaves the card's title to an
 * enclosing card (a folded node opened).
 */
export function graphBlock<L>(r: GraphResult<L>, ctx: GraphViewContext<L>, titled = true): Block {
  const n = r.node
  if (!n.op) throw new Error(`graphBlock: "${n.id}" is a leaf, not an operation`)
  return {
    node: (
      <Fork
        key={n.id}
        branches={r.inputs.map((x) => inputBlock(x, r, ctx))}
        weights={r.inputs.map((x) => graphWidth(x, ctx, r))}
        join={
          <TreeNode
            title={titled ? (n.title !== undefined ? ctx.label(n.title) : undefined) : ctx.opName?.(n.op)}
            description={titled && n.description !== undefined ? ctx.label(n.description) : undefined}
            arrowsBeside
            corner={
              ctx.opTitle ? (
                <Tooltip title={ctx.opTitle(n.op)} arrow>
                  <Box component="span" sx={{ display: 'inline-flex', cursor: 'help' }}>{ctx.chip(n.op)}</Box>
                </Tooltip>
              ) : (
                ctx.chip(n.op)
              )
            }
          />
        }
      />
    ),
    out: ctx.format(r),
    // Worked out here: on the arrow, clear of the card.
    between: true,
  }
}

/** One input of an operation, as a branch of its fork. */
function inputBlock<L>(r: GraphResult<L>, into: GraphResult<L>, ctx: GraphViewContext<L>): Block {
  const n = r.node
  const out = ctx.format(r, into)
  const own = n.view ? ctx.custom?.(r, into) : undefined
  if (own) return { node: own, out }
  const title = n.title !== undefined ? ctx.label(n.title) : undefined
  const description = n.description !== undefined ? ctx.label(n.description) : undefined
  if (!n.op) return { node: <TreeNode key={n.id} title={title} description={description} value stacked leading={ctx.actions?.(r)} actions={ctx.switches?.(r)} sx={{ flex: 1, ...offSx(r) }} />, out }
  if (!n.fold) return graphBlock(r, ctx)
  return { node: <FoldedNode key={n.id} r={r} ctx={ctx} title={title} description={description} />, out }
}

/** Folded: its title and value; opened, its inputs forked into its operation (the line leaving to its value), or the same as one formula. */
function FoldedNode<L>({ r, ctx, title, description }: { r: GraphResult<L>; ctx: GraphViewContext<L>; title?: string; description?: string }) {
  const [formula, setFormula] = useState(false)
  const n = r.node
  const inner = graphBlock(r, ctx, false)
  const label = ctx.displayLabel ?? ((f: boolean) => (f ? 'Show as boxes' : 'Show as a formula'))
  const offered = ctx.formulas !== false
  return (
    <TreeNode
      title={title}
      description={description}
      value
      stacked
      inside={formula ? <GraphFormula r={r} ctx={ctx} /> : <Column blocks={[{ ...inner, out: undefined }]} />}
      exit={!formula}
      startCollapsed
      {...(ctx.folds && { open: ctx.folds.isOpen(n.id), onToggle: (x: boolean) => ctx.folds!.toggle(n.id, x) })}
      leading={ctx.actions?.(r)}
      actions={
        <>
          {ctx.switches?.(r)}
          {offered && <DisplayToggle formula={formula} onChange={setFormula} labels={{ boxes: label(true), formula: label(false) }} />}
        </>
      }
      sx={{ flex: 1, ...offSx(r) }}
      toggleLabel={ctx.toggleLabel}
    />
  )
}
