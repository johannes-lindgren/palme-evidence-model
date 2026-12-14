import { useContext, useState, type ReactNode } from 'react'
import { Box, Tooltip } from '@mui/material'
import type { GraphOp, GraphResult } from '@repo/calc'
import type { Block } from './CalcView'
import { Column, offStyle } from './CalcView'
import { Fork } from './Fork'
import { GraphFormula } from './GraphFormula'
import { ExpandAllContext, TreeNode } from './node'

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
  /** A node's own controls (for evidence: the pencil that opens it, its on/off switch); the node puts them in its top left corner. */
  controls?: (r: GraphResult<L>) => ReactNode
  /** Offer formulas on folded nodes (default). false: boxes only, with no boxes/formula switch. */
  formulas?: boolean
  /** The labels of the boxes/formula switch: displayLabel(true) shows it as boxes, displayLabel(false) as a formula. */
  displayLabel?: (formula: boolean) => string
  /** The word above a formula's symbols ("where"). */
  formulaWhere?: string
}

/** A switched-off node stays in place, greyed: it counts as ×1. Its switch stays clear, so it can be turned back on. */
const offSx = (r: GraphResult<unknown>) => (r.node.off ? offStyle : {})

/** Which operations of a graph are open, and which show as a formula. */
export interface GraphFolds {
  /** `byDefault`: open until toggled (a node marked fold starts folded, any other open). */
  isOpen: (id: string, byDefault?: boolean) => boolean
  toggle: (id: string, open: boolean) => void
  isFormula: (id: string) => boolean
  setFormula: (id: string, formula: boolean) => void
}

/** Keeps which operations are open and which show as a formula; give it to the view as ctx.folds. */
export function useGraphFolds(): GraphFolds {
  const [open, setOpen] = useState<ReadonlyMap<string, boolean>>(new Map())
  const [formula, setFormula] = useState<ReadonlySet<string>>(new Set())
  const all = useContext(ExpandAllContext)
  return {
    isOpen: (id, byDefault = false) => all || (open.get(id) ?? byDefault),
    toggle: (id, x) => setOpen((s) => new Map(s).set(id, x)),
    isFormula: (id) => formula.has(id),
    setFormula: (id, x) =>
      setFormula((s) => {
        const n = new Set(s)
        if (x) n.add(id)
        else n.delete(id)
        return n
      }),
  }
}

/** Whether an operation's inputs are drawn as boxes: open, and not shown as its formula. */
const showsBoxes = <L,>(r: GraphResult<L>, ctx: GraphViewContext<L>) =>
  (ctx.folds?.isOpen(r.node.id, !r.node.fold) ?? !r.node.fold) && !(ctx.formulas !== false && ctx.folds?.isFormula(r.node.id))

/** How many branch widths a node takes in a fork: a card one, an open operation the sum of its inputs'. */
export function graphWidth<L>(r: GraphResult<L>, ctx: GraphViewContext<L>, into?: GraphResult<L>): number {
  if (!r.node.op || !showsBoxes(r, ctx) || (r.node.view && into && ctx.custom?.(r, into))) return 1
  return r.inputs.reduce((a, x) => a + graphWidth(x, ctx, r), 0)
}

/**
 * An operation drawn from the graph: every input side by side, each with its value on its arrow, joined in the
 * operation's card; its own value goes on the arrow below. Nothing is drawn that is not in the graph, and nothing
 * in the graph is left out: a folded input still shows its value.
 *
 * Its card folds and switches to a formula, like every box with inputs: folded or as a formula, the card stands
 * alone (the formula inside it); open, the inputs are drawn above it again. `inner`: the card is the whole inside
 * of an enclosing card, which folds and switches for it (a folded node opened); `titled` false then leaves the
 * title to that card too.
 */
export function graphBlock<L>(r: GraphResult<L>, ctx: GraphViewContext<L>, { titled = true, inner = !titled }: { titled?: boolean; inner?: boolean } = {}): Block {
  if (!r.node.op) throw new Error(`graphBlock: "${r.node.id}" is a leaf, not an operation`)
  return {
    node: <GraphOperation key={r.node.id} r={r} ctx={ctx} titled={titled} inner={inner} />,
    out: ctx.format(r),
    // Worked out here: on the arrow, clear of the card.
    between: true,
  }
}

function GraphOperation<L>({ r, ctx, titled, inner }: { r: GraphResult<L>; ctx: GraphViewContext<L>; titled: boolean; inner: boolean }) {
  const n = r.node
  const op = n.op!
  // Kept by the caller when it gives ctx.folds (so a fork widens the branch that opens), else here.
  const expandAll = useContext(ExpandAllContext)
  const [ownOpen, setOwnOpen] = useState(true)
  const [ownFormula, setOwnFormula] = useState(false)
  const open = ctx.folds ? ctx.folds.isOpen(n.id, true) : expandAll || ownOpen
  const asFormula = ctx.folds ? ctx.folds.isFormula(n.id) : ownFormula
  const controls = !inner
  const offered = controls && ctx.formulas !== false
  const boxes = !controls || (open && !(offered && asFormula))
  const card = (
    <TreeNode
      title={titled ? (n.title !== undefined ? ctx.label(n.title) : undefined) : ctx.opName?.(op)}
      description={titled && n.description !== undefined ? ctx.label(n.description) : undefined}
      arrowsBeside={boxes}
      corner={
        ctx.opTitle ? (
          <Tooltip title={ctx.opTitle(op)} arrow>
            <Box component="span" sx={{ display: 'inline-flex', cursor: 'help' }}>{ctx.chip(op)}</Box>
          </Tooltip>
        ) : (
          ctx.chip(op)
        )
      }
      {...(controls && {
        inputsAbove: true,
        open,
        onToggle: (x: boolean) => (ctx.folds ? ctx.folds.toggle(n.id, x) : setOwnOpen(x)),
        toggleLabel: ctx.toggleLabel,
        ...(offered && {
          formula: <GraphFormula r={r} ctx={ctx} />,
          asFormula,
          onFormula: (x: boolean) => (ctx.folds ? ctx.folds.setFormula(n.id, x) : setOwnFormula(x)),
          displayLabel: ctx.displayLabel,
        }),
      })}
    />
  )
  if (!boxes) return card
  return <Fork inner={inner} branches={r.inputs.map((x) => inputBlock(x, r, ctx))} weights={r.inputs.map((x) => graphWidth(x, ctx, r))} join={card} />
}

/** One input of an operation, as a branch of its fork. */
function inputBlock<L>(r: GraphResult<L>, into: GraphResult<L>, ctx: GraphViewContext<L>): Block {
  const n = r.node
  const out = ctx.format(r, into)
  const own = n.view ? ctx.custom?.(r, into) : undefined
  if (own) return { node: own, out }
  const title = n.title !== undefined ? ctx.label(n.title) : undefined
  const description = n.description !== undefined ? ctx.label(n.description) : undefined
  if (!n.op) return { node: <TreeNode key={n.id} title={title} description={description} value stacked leading={ctx.controls?.(r)} sx={{ flex: 1, ...offSx(r) }} />, out }
  if (!n.fold) return graphBlock(r, ctx)
  return { node: <FoldedNode key={n.id} r={r} ctx={ctx} title={title} description={description} />, out }
}

/** Folded: its title and value; opened, its inputs forked into its operation (the line leaving to its value), or the same as one formula. */
function FoldedNode<L>({ r, ctx, title, description }: { r: GraphResult<L>; ctx: GraphViewContext<L>; title?: string; description?: string }) {
  const n = r.node
  const inner = graphBlock(r, ctx, { titled: false })
  const label = ctx.displayLabel ?? ((f: boolean) => (f ? 'Show as boxes' : 'Show as a formula'))
  const offered = ctx.formulas !== false
  return (
    <TreeNode
      title={title}
      description={description}
      value
      stacked
      inside={<Column blocks={[{ ...inner, out: undefined }]} />}
      formula={offered ? <GraphFormula r={r} ctx={ctx} /> : undefined}
      displayLabel={label}
      exit
      startCollapsed
      {...(ctx.folds && { open: ctx.folds.isOpen(n.id), onToggle: (x: boolean) => ctx.folds!.toggle(n.id, x), asFormula: ctx.folds.isFormula(n.id), onFormula: (x: boolean) => ctx.folds!.setFormula(n.id, x) })}
      leading={ctx.controls?.(r)}
      sx={{ flex: 1, ...offSx(r) }}
      toggleLabel={ctx.toggleLabel}
    />
  )
}
