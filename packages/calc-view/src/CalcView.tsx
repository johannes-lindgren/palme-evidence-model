import { Fragment, useContext, useState, type ReactNode } from 'react'
import { Box, Link, Typography } from '@mui/material'
import { chipLatex, COMBINE_OPS, formulaOf, inlined, OPERATORS, type GraphOp, symbolsFor, toLatex, variablesOf, varKey, type Var, type ChainResult, type OperandValue, type StepResult, type TreeResult, type Unit, type Vector } from '@repo/calc'
import { chainBlocks } from './blocks'
import { Connector } from './parts'
import { ExpandAllContext, TreeNode } from './node'
import { operation } from './operation'
import { ChainFormula, Tex } from './Formula'
import { Fork } from './Fork'
import { texNumber } from './tex'
import { DEF_ATTR } from './jump'
import { VectorInfo } from './VectorInfo'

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
   * The controls of one or more pieces of evidence (a pencil that opens it, its on/off switch), the same everywhere a box stands for evidence:
   * the suspect's tree and any calculation with a step that is evidence (step.evidence).
   */
  evidenceControls?: (ids: string[]) => ReactNode
  /** An input's value as written in a box, editable where the app allows it (e.g. the 0 and the 482 of 0 of 482). */
  editValue?: (id: string) => ReactNode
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
export const GRAPH_OP_SIGN = Object.fromEntries(COMBINE_OPS.map((op) => [op, `$${OPERATORS[op].sign}$`])) as Record<GraphOp, string>

/** An operator's chip: its sign from the one definition of the operator (operators.ts), in chains and graphs alike. */
export function GraphOpChip({ op }: { op: GraphOp }) {
  return (
    <Box component="span" sx={{ fontSize: op === 'sum' || op === 'product' ? '1.25rem' : '1.1rem', lineHeight: 1 }}>
      <Tex latex={OPERATORS[op].sign} />
    </Box>
  )
}

/** A switched-off piece of evidence: greyed out, its switch still in sight. */
export const offStyle = { '& > :not(.node-actions)': { opacity: 0.45, filter: 'grayscale(1)' } }

const defaultDisplayLabel = (formula: boolean) => (formula ? 'Show as boxes' : 'Show as a formula')

/**
 * A chain drawn as boxes or as one formula, switched by the button in its node's corner (boxes only when ctx.formulas is false). The model's
 * display is where it starts. Both stay mounted and only one is shown, so switching back to boxes
 * brings back every nested box as it was left (collapsed, or itself switched to a formula).
 */
function display<L>(r: ChainResult<L>, ctx: ViewContext<L>, symbol?: string) {
  const offered = ctx.formulas !== false
  // Every card that folds offers both (the node's own switch), so the switch is always where it is expected.
  return {
    boxes: <Column blocks={chainBlocks(r, ctx)} />,
    formula: offered ? <ChainFormula r={r} ctx={ctx} symbol={symbol} /> : undefined,
    startFormula: offered && r.chain.display === 'formula',
    displayLabel: ctx.displayLabel ?? defaultDisplayLabel,
  }
}

/**
 * A number a step used, when it comes from another calculation: that calculation itself, drawn exactly as where it is
 * worked out (the same card, title, value and inside), never a copy or a link. A value from earlier in the same chain
 * is in sight above: its name and value.
 */
function RefValue<L>({ o, ctx, label }: { o: OperandValue; ctx: ViewContext<L>; label?: string }) {
  if (!o.ref) return null
  if (o.ref.result)
    return (
      <Box sx={{ mt: 1, textAlign: 'left' }}>
        {(label || o.ref.oneMinus) && (
          <Typography variant="caption" color="text.secondary" component="div">
            {label}
            {o.ref.oneMinus && '1 − '}
          </Typography>
        )}
        <ChainCard b={o.ref.result as ChainResult<L>} ctx={ctx} reused />
        <Box sx={{ display: 'flex', justifyContent: 'center' }}>
          <Connector label={ctx.format(o.ref.value, o.ref.unit)} head={false} />
        </Box>
      </Box>
    )
  return (
    <Typography variant="caption" color="text.secondary" component="div" sx={{ lineHeight: 1.5 }}>
      {label}
      {o.ref.oneMinus && '1 − '}
      {o.ref.title !== undefined && ctx.label(o.ref.title as L)}: <b>{ctx.format(o.ref.value, o.ref.unit)}</b>
    </Typography>
  )
}

/** A box (or group) and the value that comes out of it, written on the arrow below it. */
export interface Block {
  node: ReactNode
  out?: string
  /** The box is an operation, so its value is computed: drawn on the arrow, clear of the box, not on its edge. */
  between?: boolean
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
          {n > 0 && <Connector label={blocks[n - 1].out} between={blocks[n - 1].between} />}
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

/** A step that joins branches drawn above it: whether they are drawn, and its fold and formula switch. */
interface StepJoin {
  open: boolean
  onToggle: (open: boolean) => void
  /** The step alone as a formula; none where formulas are not offered. */
  formula?: ReactNode
  asFormula: boolean
  onFormula: (formula: boolean) => void
  /** The branches are drawn above (open, as boxes). */
  boxes: boolean
}

/**
 * One step as a node: title, grey line(s), its inputs, and what it does (× 483) in its corner. `join`: the step joins
 * branches drawn above it, and folds and switches to its formula for them.
 */
export function StepBox<L>({ r, ctx, join }: { r: StepResult<L>; ctx: ViewContext<L>; join?: StepJoin }) {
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
      {r.ref && <RefValue o={{ value: r.operand ?? NaN, ref: r.ref }} ctx={ctx} />}
      {s.op === 'average' && <VectorInfo v={s.over} ctx={ctx} />}
      {s.op === 'normal' && r.parts && (
        <>
          <RefValue o={r.parts.centre} ctx={ctx} />
          <RefValue o={r.parts.sd} ctx={ctx} />
        </>
      )}
      {r.inputs.length > 0 && !(s.op === 'beta' && s.where) && ctx.inputs?.(r.inputs, oneMinusInput(s) ? '1 − ' : undefined)}
    </>
  )
  if (s.op === 'beta' && r.beta) return <CountedShare r={r} ctx={ctx} />
  // A start that is another calculation's value is that calculation, drawn exactly as if it were written here.
  if (s.op === 'start' && r.ref?.result && !r.ref.oneMinus && !r.off) return <ChainCard b={r.ref.result as ChainResult<L>} ctx={ctx} reused />
  const node = <TreeNode title={ctx.label(s.title)} description={s.line && ctx.label(s.line)} corner={s.op === 'sum' || s.op === 'product' || s.op === 'share' ? <GraphOpChip op={s.op} /> : operation(r, ctx)} value={s.op === 'start' || s.op === 'average' || s.op === 'beta'} arrowsBeside={(s.op === 'sum' || s.op === 'product' || s.op === 'share') && (!join || join.boxes)} body={body} {...(join && { inputsAbove: true, open: join.open, onToggle: join.onToggle, toggleLabel: ctx.toggleLabel, ...(join.formula && { formula: join.formula, asFormula: join.asFormula, onFormula: join.onFormula, displayLabel: ctx.displayLabel ?? defaultDisplayLabel }) })} leading={s.evidence && ctx.evidenceControls?.([s.evidence])} sx={r.off ? offStyle : undefined} />
  // A named step can be used by other trees: mark where it is defined, so they can link to it.
  return s.id ? <Box {...{ [DEF_ATTR]: s.id }} sx={{ width: '100%', scrollMarginTop: 80 }}>{node}</Box> : node
}

/**
 * A share counted as x of n, drawn from its formula (formulaOf), like every chain: as boxes, x and n are input boxes
 * whose arrows meet in the operation, the formula's own expression on its chip; as a formula, the general formula
 * with its where list. The card folds and switches like every other.
 */
function CountedShare<L>({ r, ctx }: { r: StepResult<L>; ctx: ViewContext<L> }) {
  const s = r.step
  const one: ChainResult<L> = { chain: { steps: [s] }, steps: [r], value: r.value, unit: r.unit }
  const expr = formulaOf(one)
  const vars = variablesOf(expr)
  const symbols = symbolsFor(vars)
  const number = (x: number) => texNumber(String(x))
  const input = (v: Var): Block => ({
    node: (
      <TreeNode
        key={varKey(v)}
        value
        title={<Tex latex={symbols.get(varKey(v))!} />}
        description={v.title !== undefined ? ctx.label(v.title as L) : undefined}
        body={ctx.editValue ? ctx.editValue(v.id) : undefined}
        sx={{ flex: 1 }}
      />
    ),
    out: ctx.format(v.value, ''),
  })
  const operationBox = (
    <TreeNode
      arrowsBeside
      corner={
        <Box component="span" sx={{ fontSize: '1rem' }}>
          <Tex latex={chipLatex(expr) ?? toLatex(expr, { variable: (v) => symbols.get(varKey(v))!, number })} />
        </Box>
      }
    />
  )
  const node = (
    <TreeNode
      title={ctx.label(s.title)}
      description={s.line && ctx.label(s.line)}
      value
      inside={<Fork inner branches={vars.map(input)} join={operationBox} />}
      formula={ctx.formulas !== false ? <ChainFormula r={one} ctx={ctx} /> : undefined}
      displayLabel={ctx.displayLabel ?? defaultDisplayLabel}
      toggleLabel={ctx.toggleLabel}
      exit
      leading={s.evidence && ctx.evidenceControls?.([s.evidence])}
      sx={r.off ? offStyle : undefined}
    />
  )
  return s.id ? <Box {...{ [DEF_ATTR]: s.id }} sx={{ width: '100%', scrollMarginTop: 80 }}>{node}</Box> : node
}

/**
 * Branches side by side, each in a light frame, feeding the sum box below. Each branch's arrow runs
 * unbroken from its last box, down to the frame's edge, across it, and into the sum box.
 */
export function Branches<L>({ r, ctx }: { r: StepResult<L>; ctx: ViewContext<L> }) {
  // The step folds and switches to its formula like every box with inputs: folded or as a formula, it stands alone
  // (the formula inside it, the step alone, built like CountedShare's); open as boxes, the branches are drawn above it.
  const expandAll = useContext(ExpandAllContext)
  const [ownOpen, setOpen] = useState(true)
  const [asFormula, setFormula] = useState(false)
  const open = expandAll || ownOpen
  const offered = ctx.formulas !== false
  const boxes = open && !(offered && asFormula)
  const one: ChainResult<L> = { chain: { steps: [r.step] }, steps: [r], value: r.value, unit: r.unit }
  const join: StepJoin = { open, onToggle: setOpen, formula: offered ? <ChainFormula r={one} ctx={ctx} /> : undefined, asFormula, onFormula: setFormula, boxes }
  if (!boxes) return <StepBox r={r} ctx={ctx} join={join} />
  // Branches always sit side by side and each needs room; the tree around them scrolls sideways.
  const minWidth = columnsOf(r) * BRANCH_MIN_WIDTH
  return (
    <Box sx={{ width: '100%' }}>
      <Box sx={{ minWidth }}>
        <Box sx={{ display: 'flex', gap: { xs: 0.75, sm: 1.5 }, alignItems: 'stretch' }}>
          {r.branches!.map((b, n) => (
            <Branch key={n} b={inlined(b)} reused={inlined(b) !== b} ctx={ctx} />
          ))}
        </Box>
        <Box data-fork-join sx={{ display: 'contents' }}>
          <StepBox r={r} ctx={ctx} join={join} />
        </Box>
      </Box>
    </Box>
  )
}

/** How many columns a step's branches take: a branch that forks again takes one per branch inside it, so a deeper branch gets more room. */
const columnsOf = <L,>(r: StepResult<L>): number =>
  r.branches ? r.branches.reduce((n, b) => n + chainColumns(inlined(b)), 0) : countedInputs(r) ?? 1

/** A counted share (x of n) draws its inputs side by side, as a fork (CountedShare): one column each. */
const countedInputs = <L,>(r: StepResult<L>): number | undefined =>
  r.step.op === 'beta' && r.beta ? variablesOf(formulaOf({ chain: { steps: [r.step] }, steps: [r], value: r.value, unit: r.unit })).length : undefined
const chainColumns = <L,>(c: ChainResult<L>): number => Math.max(1, ...c.steps.map(columnsOf))

/** One branch of a sum: its own frame, drawn as boxes or a formula, and its arrow into the sum box. */
function Branch<L>({ b, reused, ctx }: { b: ChainResult<L>; reused?: boolean; ctx: ViewContext<L> }) {
  const d = display(b, ctx)
  // A branch with no title of its own is just its boxes: no empty frame around them. A titled one is its card. Either
  // is only as tall as its content; a line runs from it down to its value, level with the other branches'.
  return (
    <Box sx={{ flex: chainColumns(b), minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <Box sx={{ width: '100%' }}>{b.chain.title ? <ChainCard b={b} ctx={ctx} reused={reused} /> : d.boxes}</Box>
      <Box sx={{ flex: 1, minHeight: 0, width: 2, bgcolor: 'text.secondary' }} />
      <Connector label={ctx.format(b.value, b.unit)} />
    </Box>
  )
}

/**
 * A titled chain as a card: title, description, its boxes (or formula) inside. The same card wherever the chain is
 * drawn: as a branch, or where another calculation uses its value, so a reused calculation looks as if written there.
 */
function ChainCard<L>({ b, ctx, reused = false }: { b: ChainResult<L>; ctx: ViewContext<L>; reused?: boolean }) {
  const d = display(b, ctx)
  return (
    <TreeNode
      title={b.chain.title !== undefined ? ctx.label(b.chain.title) : undefined}
      description={b.chain.description !== undefined ? ctx.label(b.chain.description) : undefined}
      // A value: its badge is on the arrow just below.
      value
      inside={d.boxes}
      formula={d.formula}
      startFormula={d.startFormula}
      displayLabel={d.displayLabel}
      exit
      startCollapsed={startsFolded(ctx.folds, b.chain.id, reused)}
      toggleLabel={ctx.toggleLabel}
      fallback="transparent"
    />
  )
}

/** A whole tree in a frame: title, description, the boxes (or its formula, when display is 'formula'), and the result on the last arrow. */
export function CalcTreeView<L>({
  result,
  ctx,
  hideResult,
  corner,
  startCollapsed,
}: {
  result: TreeResult<L>
  ctx: ViewContext<L>
  /** Start with only the title, description and value; the plus shows the inside. */
  startCollapsed?: boolean
  /** Leave out the result at the bottom (the arrow under the tree shows it). */
  hideResult?: boolean
  /** The top-left corner, when it should say what the tree does to the value before it (e.g. "÷ 14,000 people") rather than its result. */
  corner?: string
}) {
  const tree = result.tree
  const d = display(result, ctx, tree.symbol)
  // Too wide for the screen (branches side by side): the boxes scroll sideways.
  const scroll = (content: ReactNode) => (
    <Box sx={{ overflowX: 'auto' }}>
      <Box sx={{ width: '100%', minWidth: 'fit-content' }}>{content}</Box>
    </Box>
  )
  // A tree that stands alone has its value where every box has it: on the line leaving the card, folded or not.
  const out = !hideResult
  return (
    // Marks where the tree is defined, so other trees can link to it.
    <Box {...{ [DEF_ATTR]: tree.id }} sx={{ width: '100%', scrollMarginTop: 80 }}>
      <TreeNode
        title={ctx.label(tree.titleOff && anyOff(result) ? tree.titleOff : tree.title)}
        description={tree.description && ctx.label(tree.description)}
        links={ctx.treeLinks?.(tree.id)}
        // Given a corner, the tree is an operation on the value before it; else it is a value, whose badge is on the
        // arrow below (drawn by the caller when hideResult, else here).
        corner={corner}
        value={!corner}
        exit={hideResult || out}
        startCollapsed={startCollapsed}
        toggleLabel={ctx.toggleLabel}
        fallback="action.hover"
        inside={scroll(d.boxes)}
        formula={d.formula && scroll(d.formula)}
        startFormula={d.startFormula}
        displayLabel={d.displayLabel}
      />
      {/* The tree's value: on the line out of its card, with no arrow into nothing. */}
      {out && (
        <Box sx={column}>
          <Connector label={ctx.format(result.value, result.unit)} head={false} between={!!corner} />
        </Box>
      )}
    </Box>
  )
}
