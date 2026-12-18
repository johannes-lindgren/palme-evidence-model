import type { ReactNode } from 'react'
import { Box } from '@mui/material'
import { COMBINE_OPS, failed, OPERATORS, operatorOf, VECTOR_OPS, resolve, type CalcError, type GraphOp, type Result, type ChainResult, type TreeResult, type Unit, type Vector } from '@repo/calc'
import { Connector } from './parts'
import { Tex } from './Formula'
import { NodeTree, passedOn, type CardControls, type ViewNode } from './view-node'
import { boxNode } from './BoxView'

/** What the renderer needs from the app: how to write labels and values, show inputs, open links. */
/**
 * A view's exceptions to which boxes start folded, by id (a tree's or a named chain's). By default a reused calculation
 * (one drawn where another uses its value) starts folded and every other box starts open; `open` lists reused ones to
 * start open, `folded` other ones to start folded. The reader can still fold and unfold every box.
 */
export interface Folds {
  open?: string[]
  folded?: string[]
}

/** Whether a box starts folded: reused ones do, others don't, unless the view says otherwise. */
export const startsFolded = (folds: Folds | undefined, id: string | undefined, reused: boolean): boolean =>
  id === undefined ? reused : reused ? !folds?.open?.includes(id) : !!folds?.folded?.includes(id)

export interface ViewContext<L> {
  label: (l: L) => string
  /** This view's exceptions to which boxes start folded. */
  folds?: Folds
  format: (value: number, unit: Unit) => string
  /** Why a value could not be worked out, in a few words: written where the value would be. Defaults to "–". */
  error?: (e: CalcError) => string
  /** Written instead of the reason where the error came in from another box: the reason is only true of the box it arose in. Defaults to the reason. */
  passedOn?: (e: CalcError) => string
  /** The inputs of a box, e.g. "Share of men: 0.5". */
  inputs?: (ids: string[], prefix?: string) => ReactNode
  onOpen?: (link: string) => void
  /** Links under a tree's description, e.g. to a write-up about it. */
  treeLinks?: (treeId: string) => ReactNode
  /** The label of a node's collapse chevron. */
  toggleLabel?: (open: boolean) => string
  /** The word above a formula's symbols ("where"). */
  formulaWhere?: string
  /** A number in a formula, as plain text (e.g. 14,000 or 0,25); defaults to whole numbers exactly, others to three significant figures. */
  formulaNumber?: (x: number) => string
  /** Go to another tree (or named step) used here; defaults to scrolling to where it is defined on the page. */
  onRef?: (id: string) => void
  /** The tooltip of a link to another tree's definition. */
  refLabel?: string
  /** Offer formulas (default). false: boxes only, with no boxes/formula switch, e.g. in an overview where the maths is in a detailed view. */
  formulas?: boolean
  /** A vector (a list of numbers given as data): what it is and where it comes from. Defaults to its title and how many entries it has. */
  vector?: (v: Vector<L>) => ReactNode
  /** The labels of a node's boxes/formula switch: displayLabel(true) shows it as boxes, displayLabel(false) as a formula. */
  displayLabel?: (formula: boolean) => string
  /**
   * The controls of one or more pieces of evidence (its on/off switch, a pencil that opens it), the same everywhere a box stands for evidence:
   * the suspect's tree and any calculation with a step that is evidence (step.evidence). The box places them.
   */
  evidenceControls?: (ids: string[]) => CardControls | undefined
  /**
   * The controls of a box that is not evidence, by its id: the pencil that opens the box itself (every box worked out
   * from inputs has one, `operation`; a given value when it depends on a parameter: `params`, its own and those of the
   * boxes that go into it; the parameters that are its own are the node's `params`), and its switch where it can be
   * switched off (the app knows where: see switchable in @repo/calc). The box places them.
   */
  boxControls?: (id: string, params: string[], title: string, operation: boolean) => CardControls | undefined
  /** An input's value as written in a box, editable where the app allows it (e.g. the 0 and the 482 of 0 of 482). */
  editValue?: (id: string) => ReactNode
  /** What an input is, in words (with its unit, if it has one): written in the box of its own that it is drawn as. */
  inputLabel?: (id: string) => string
}

/** A value as written on an arrow or in a list, or in its place why there is none. `passed`: an error in it came from another box. */
export const written = <L,>(ctx: Pick<ViewContext<L>, 'format' | 'error' | 'passedOn'>, r: Result | undefined, unit: Unit, passed?: boolean): string => {
  if (r?.ok) return ctx.format(r.value, unit)
  const say = (passed && ctx.passedOn) || ctx.error
  return r && say ? say(r.error) : '–'
}

/** Some step of the chain, or of a branch inside it, is evidence that is switched off. */
const anyOff = <L,>(c: ChainResult<L>): boolean => c.steps.some((s) => s.off || (s.branches ?? []).some(anyOff))

/** A share in symbols: each value over the sum of all (the 1-norm). */
export const SHARE_LATEX = OPERATORS.share.sign

/** The chip of a share: the same wherever a share is drawn. */
export const ShareChip = () => (
  <Box component="span" sx={{ fontSize: '1.1rem', lineHeight: 1 }}>
    <Tex latex={SHARE_LATEX} />
  </Box>
)

/** Each graph operation's sign, as its chip and the legend show it (maths between dollar signs). */
export const GRAPH_OP_SIGN = Object.fromEntries([...COMBINE_OPS, ...VECTOR_OPS].map((op) => [op, `$${operatorOf(op).sign}$`])) as Record<GraphOp, string>

/** An operator's chip: its sign from the one definition of the operator (operators.ts), in chains and graphs alike. */
export function GraphOpChip({ op }: { op: GraphOp }) {
  return (
    <Box component="span" sx={{ fontSize: op === 'sum' || op === 'product' ? '1.25rem' : '1.1rem', lineHeight: 1 }}>
      <Tex latex={operatorOf(op).sign} />
    </Box>
  )
}

/**
 * A box that can be switched off: off, it is greyed out, its switch still in sight. It greys out and comes back
 * gradually both ways, so the transition is on whether it is on or off (none with reduced motion).
 */
export const offStyle = (off: boolean | undefined) => ({
  '& > :not(.node-actions)': {
    transition: 'opacity 250ms ease, filter 250ms ease',
    '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
    ...(off && { opacity: 0.45, filter: 'grayscale(1)' }),
  },
})


/** A box (or group) and the value that comes out of it, written on the arrow below it. */
export interface Block {
  node: ReactNode
  out?: ReactNode
  /** The box is an operation, so its value is computed: drawn on the arrow, clear of the box, not on its edge. */
  between?: boolean
  /** What comes out is an error: its arrow is red. */
  error?: boolean
  /** What comes out can be typed in, on its badge. */
  editable?: boolean
}


const column = { width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' } as const

/** A chain as boxes: resolved into one box per named value (resolve in @repo/calc), drawn from its last box. */
export function chainNode<L>(r: ChainResult<L>, ctx: ViewContext<L>, key: string, card: Partial<ViewNode['card']> = {}, symbol?: string): ViewNode {
  const res = resolve(r, ctx.label, r.chain.id ?? key)
  return boxNode(res, res.root, ctx, key, card, symbol)
}

/** A whole tree as a node: its steps joined in its card, the tree's value. `corner`: it is an operation on the value before it. */
export function treeNode<L>(result: TreeResult<L>, ctx: ViewContext<L>, { startCollapsed, corner }: { startCollapsed?: boolean; corner?: string } = {}): ViewNode {
  const tree = result.tree
  return {
    ...chainNode(
      result,
      ctx,
      tree.id,
      {
        title: ctx.label(tree.titleOff && anyOff(result) ? tree.titleOff : tree.title),
        links: ctx.treeLinks?.(tree.id),
        ...(corner !== undefined && { corner, value: false }),
      },
      tree.symbol,
    ),
    startOpen: !startCollapsed && !startsFolded(ctx.folds, tree.id, false),
    def: tree.id,
    ...(corner !== undefined && { arrowIn: true }),
  }
}

/** A whole tree: its steps, joined in its card (the tree's value), and the value on the line out of it. */
export function CalcTreeView<L>({
  result,
  ctx,
  hideResult,
  corner,
  startCollapsed,
}: {
  result: TreeResult<L>
  ctx: ViewContext<L>
  /** Start with only the title, description and value. */
  startCollapsed?: boolean
  /** Leave out the result at the bottom (the arrow under the tree shows it). */
  hideResult?: boolean
  /** On the card's top edge, when it should say what the tree does to the value before it (e.g. "÷ 14,000 people") rather than being a value. */
  corner?: string
}) {
  const root = treeNode(result, ctx, { startCollapsed, corner })
  return (
    <Box sx={{ width: '100%' }}>
      <NodeTree root={root} />
      {/* The tree's value: on the line out of its card, with no arrow into nothing. */}
      {!hideResult && (
        <Box sx={column}>
          <Connector label={written(ctx, result, result.unit, passedOn(root))} head={false} between={!!corner} error={failed(result)} />
        </Box>
      )}
    </Box>
  )
}
