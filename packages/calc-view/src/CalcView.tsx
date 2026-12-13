import { Fragment, type ReactNode } from 'react'
import { Box, Link, Typography } from '@mui/material'
import type { StepResult, TreeResult, Unit } from '@repo/calc'
import { chainBlocks } from './blocks'
import { Connector } from './parts'
import { TreeNode } from './node'
import { operation } from './operation'
import { ChainFormula } from './Formula'

/** What the renderer needs from the app: how to write labels and values, show inputs, open links. */
export interface ViewContext<L> {
  label: (l: L) => string
  format: (value: number, unit: Unit) => string
  /** The inputs of a box, e.g. "Share of men: 0.5". */
  inputs?: (ids: string[], prefix?: string) => ReactNode
  onOpen?: (link: string) => void
  /** Links under a tree's description, e.g. to a write-up about it. */
  treeLinks?: (treeId: string) => ReactNode
  /** The label of a node's minus/plus button. */
  toggleLabel?: (open: boolean) => string
  /** The word above a formula's symbols ("where"). */
  formulaWhere?: string
  /** A number in a formula, as plain text (e.g. 14,000 or 0,25); defaults to whole numbers exactly, others to three significant figures. */
  formulaNumber?: (x: number) => string
}

/** A box (or group) and the value that comes out of it, written on the arrow below it. */
export interface Block {
  node: ReactNode
  out?: string
}

/** The narrowest a branch may be, in pixels; below this the branches scroll sideways. */
export const BRANCH_MIN_WIDTH = 200

const column = { width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' } as const

/** Boxes one under the other, joined by arrows; each arrow carries the value so far. */
export function Column({ blocks }: { blocks: Block[] }) {
  return (
    <Box sx={column}>
      {blocks.map((b, n) => (
        <Fragment key={n}>
          {n > 0 && <Connector label={blocks[n - 1].out} />}
          {b.node}
        </Fragment>
      ))}
    </Box>
  )
}

/** The step uses 1 − an input (e.g. the legal share from the illegal share). */
const oneMinusInput = <L,>(s: StepResult<L>['step']) => {
  const o = 'by' in s ? s.by : 'value' in s ? s.value : undefined
  return typeof o === 'object' && 'input' in o && !!o.oneMinus
}

/** One step as a node: title, grey line(s), its inputs, and what it does (× 483) in its corner. */
export function StepBox<L>({ r, ctx }: { r: StepResult<L>; ctx: ViewContext<L> }) {
  const s = r.step
  const body = (
    <>
      {s.lines?.map((l, n) => (
        <Typography key={n} variant="body2" color="text.secondary">
          {l.label &&
            (l.link && ctx.onOpen ? (
              <Link component="button" underline="hover" color="text.primary" onClick={() => ctx.onOpen!(l.link!)} sx={{ fontWeight: 600, verticalAlign: 'baseline' }}>
                {ctx.label(l.label)}
              </Link>
            ) : (
              <Box component="span" sx={{ fontWeight: 600, color: 'text.primary' }}>
                {ctx.label(l.label)}
              </Box>
            ))}
          {l.label && ': '}
          {ctx.label(l.text)}
        </Typography>
      ))}
      {r.ref && (
        <Typography variant="caption" color="text.secondary" component="div" sx={{ lineHeight: 1.5 }}>
          {r.ref.oneMinus && '1 − '}
          {r.ref.title !== undefined && ctx.label(r.ref.title)}: <b>{ctx.format(r.ref.value, r.ref.unit)}</b>
        </Typography>
      )}
      {r.inputs.length > 0 && ctx.inputs?.(r.inputs, oneMinusInput(s) ? '1 − ' : undefined)}
    </>
  )
  return <TreeNode title={ctx.label(s.title)} description={s.line && ctx.label(s.line)} corner={operation(r, ctx)} body={body} />
}

/**
 * Branches side by side, each in a light frame, feeding the sum box below. Each branch's arrow runs
 * unbroken from its last box, down to the frame's edge, across it, and into the sum box.
 */
export function Branches<L>({ r, ctx }: { r: StepResult<L>; ctx: ViewContext<L> }) {
  // Branches always sit side by side and each needs room; the tree around them scrolls sideways.
  const minWidth = r.branches!.length * BRANCH_MIN_WIDTH
  return (
    <Box sx={{ width: '100%' }}>
      <Box sx={{ minWidth }}>
        <Box sx={{ display: 'flex', gap: { xs: 0.75, sm: 1.5 }, alignItems: 'stretch' }}>
          {r.branches!.map((b, n) => (
            <Box key={n} sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <TreeNode
                title={b.chain.title && ctx.label(b.chain.title)}
                corner={ctx.format(b.value, b.unit)}
                inside={b.chain.display === 'formula' ? <ChainFormula r={b} ctx={ctx} /> : <Column blocks={chainBlocks(b, ctx)} />}
                exit
                toggleLabel={ctx.toggleLabel}
                fallback="transparent"
                sx={{ flex: 1 }}
              />
              <Connector label={ctx.format(b.value, b.unit)} />
            </Box>
          ))}
        </Box>
        <StepBox r={r} ctx={ctx} />
      </Box>
    </Box>
  )
}

/** A whole tree in a frame: title, description, the boxes (or its formula, when display is 'formula'), and the result on the last arrow. */
export function CalcTreeView<L>({
  result,
  ctx,
  hideResult,
  corner,
}: {
  result: TreeResult<L>
  ctx: ViewContext<L>
  /** Leave out the result at the bottom (the arrow under the tree shows it). */
  hideResult?: boolean
  /** The top-left corner, when it should say what the tree does to the value before it (e.g. "÷ 14,000 people") rather than its result. */
  corner?: string
}) {
  const tree = result.tree
  return (
    <TreeNode
      title={ctx.label(tree.title)}
      description={tree.description && ctx.label(tree.description)}
      links={ctx.treeLinks?.(tree.id)}
      corner={corner ?? ctx.format(result.value, result.unit)}
      exit={hideResult}
      toggleLabel={ctx.toggleLabel}
      fallback="action.hover"
      inside={
        /* Too wide for the screen (branches side by side): the boxes scroll sideways, the result with them. */
        <Box sx={{ overflowX: 'auto', pb: hideResult ? 0 : 0.5 }}>
          <Box sx={{ width: '100%', minWidth: 'fit-content' }}>
            {tree.display === 'formula' ? <ChainFormula r={result} ctx={ctx} symbol={tree.symbol} /> : <Column blocks={chainBlocks(result, ctx)} />}
            {/* The tree's result: a line down from the last box to the value, with no arrow into nothing. */}
            {!hideResult && (
              <Box sx={column}>
                <Connector label={ctx.format(result.value, result.unit)} head={false} />
              </Box>
            )}
          </Box>
        </Box>
      }
    />
  )
}
