import type { ReactNode } from 'react'
import { Box, Link, Typography } from '@mui/material'
import { chipLatex, COMBINE_OPS, formulaOf, inlined, OPERATORS, type GraphOp, symbolsFor, toLatex, variablesOf, varKey, type Var, type ChainResult, type OperandValue, type StepResult, type TreeResult, type Unit, type Vector } from '@repo/calc'
import { Connector } from './parts'
import { operation } from './operation'
import { ChainFormula, Tex } from './Formula'
import { NodeTree, type ViewNode } from './view-node'
import { texNumber } from './tex'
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
 * A number a step used, when it comes from another calculation: that calculation itself, drawn exactly as where it is
 * worked out (the same card, title, value and inside), never a copy or a link. A value from earlier in the same chain
 * is in sight above: its name and value.
 */
/** A box (or group) and the value that comes out of it, written on the arrow below it. */
export interface Block {
  node: ReactNode
  out?: ReactNode
  /** The box is an operation, so its value is computed: drawn on the arrow, clear of the box, not on its edge. */
  between?: boolean
}

const column = { width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' } as const

/** The step uses 1 − an input (e.g. the legal share from the illegal share). */
const oneMinusInput = <L,>(s: StepResult<L>['step']) => {
  const o = 'by' in s ? s.by : 'value' in s ? s.value : undefined
  return typeof o === 'object' && 'input' in o && !!o.oneMinus
}

/** The step computes its value from the one coming in (an operation), rather than being a value card: a start, a sum, an average. */
export const computes = <L,>(s: StepResult<L> | undefined): boolean =>
  !!s && !s.branches && s.step.op !== 'start' && s.step.op !== 'sum' && s.step.op !== 'product' && s.step.op !== 'share' && s.step.op !== 'average'

/** A number the step used that another calculation works out: that calculation, as an input drawn above the step. */
const refInput = <L,>(o: OperandValue | undefined, ctx: ViewContext<L>, key: string): ViewNode[] =>
  o?.ref?.result ? [{ ...chainCard(o.ref.result as ChainResult<L>, ctx, key, true), out: ctx.format(o.ref.value, o.ref.unit) }] : []

/** A number the step used from another calculation that is not drawn (no chain to draw): its title and value, in words. */
function RefLine<L>({ o, ctx }: { o: OperandValue; ctx: ViewContext<L> }) {
  if (!o.ref || o.ref.result) return null
  return (
    <Typography variant="caption" color="text.secondary" component="div" sx={{ lineHeight: 1.5 }}>
      {o.ref.oneMinus && '1 − '}
      {o.ref.title !== undefined && ctx.label(o.ref.title as L)}: <b>{ctx.format(o.ref.value, o.ref.unit)}</b>
    </Typography>
  )
}

const labels = <L,>(ctx: ViewContext<L>) => ({ toggleLabel: ctx.toggleLabel, displayLabel: ctx.displayLabel ?? defaultDisplayLabel })

/** A step's own sign, from its formula (chipLatex): a bell curve's N. */
const stepChip = <L,>(one: ChainResult<L>): ReactNode => {
  const latex = chipLatex(formulaOf(one))
  return latex ? <Tex latex={latex} /> : undefined
}

/** One step as a node for the one drawing: its card, with the step before it (and any calculation it uses) as inputs. */
function stepNode<L>(r: StepResult<L>, ctx: ViewContext<L>, key: string, upTo: ChainResult<L>, prev?: ViewNode): ViewNode {
  const s = r.step
  const base = { key, out: ctx.format(r.value, r.unit), between: computes(r), def: s.id, ...labels(ctx) }
  const before = prev ? [prev] : []
  const one: ChainResult<L> = { chain: { steps: [s] }, steps: [r], value: r.value, unit: r.unit }
  const leading = s.evidence && ctx.evidenceControls?.([s.evidence])
  const sx = r.off ? offStyle : undefined
  // A start that is another calculation's value is that calculation, drawn exactly as if it were written here.
  if (s.op === 'start' && r.ref?.result && !r.ref.oneMinus && !r.off) return { ...chainCard(r.ref.result as ChainResult<L>, ctx, key, true), out: base.out, def: s.id }
  // A share counted as x of n: x and n are its inputs, the formula's own expression on its chip.
  if (s.op === 'beta' && r.beta) {
    const expr = formulaOf(one)
    const vars = variablesOf(expr)
    const symbols = symbolsFor(vars)
    const input = (v: Var): ViewNode => ({
      key: `${key}.${varKey(v)}`,
      card: { title: <Tex latex={symbols.get(varKey(v))!} />, description: v.title !== undefined ? ctx.label(v.title as L) : undefined, body: ctx.editValue?.(v.id), value: true, sx: { flex: 1 } },
      inputs: [],
      out: ctx.format(v.value, ''),
      folds: false,
      startOpen: true,
    })
    return {
      ...base,
      card: {
        title: ctx.label(s.title),
        description: s.line && ctx.label(s.line),
        corner: (
          <Box component="span" sx={{ fontSize: '1rem' }}>
            <Tex latex={chipLatex(expr) ?? toLatex(expr, { variable: (v) => symbols.get(varKey(v))!, number: (x: number) => texNumber(String(x)) })} />
          </Box>
        ),
        arrowsBeside: true,
        leading,
        sx,
      },
      inputs: [...before, ...vars.map(input)],
      folds: true,
      startOpen: true,
      formula: ctx.formulas !== false ? <ChainFormula r={upTo} ctx={ctx} /> : undefined,
    }
  }
  const combine = s.op === 'sum' || s.op === 'product' || s.op === 'share'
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
      {r.ref && <RefLine o={{ value: r.operand ?? NaN, ref: r.ref }} ctx={ctx} />}
      {s.op === 'average' && <VectorInfo v={s.over} ctx={ctx} />}
      {s.op === 'normal' && r.parts && (
        <>
          <RefLine o={r.parts.centre} ctx={ctx} />
          <RefLine o={r.parts.sd} ctx={ctx} />
        </>
      )}
      {r.inputs.length > 0 && !(s.op === 'beta' && s.where) && ctx.inputs?.(r.inputs, oneMinusInput(s) ? '1 − ' : undefined)}
    </>
  )
  const refs = [
    ...refInput(r.ref ? { value: r.operand ?? NaN, ref: r.ref } : undefined, ctx, `${key}.ref`),
    ...refInput(r.parts?.centre, ctx, `${key}.centre`),
    ...refInput(r.parts?.sd, ctx, `${key}.sd`),
  ]
  const branches = (r.branches ?? []).map((b, n) => {
    const x = inlined(b)
    const k = `${key}.${n}`
    const node = x.chain.title ? chainCard(x, ctx, k, x !== b) : chainNode(x, ctx, k)
    return { ...node, out: ctx.format(x.value, x.unit) }
  })
  return {
    ...base,
    card: {
      title: ctx.label(s.title),
      description: s.line && ctx.label(s.line),
      // The operator's chip; else what it does to the value (× 483); else the sign its formula has (a bell curve).
      corner: combine ? <GraphOpChip op={s.op} /> : operation(r, ctx) ?? stepChip(one),
      value: s.op === 'start' || s.op === 'average' || s.op === 'beta',
      arrowsBeside: combine || refs.length > 0,
      body,
      leading,
      sx,
    },
    inputs: [...before, ...refs, ...branches],
    // Like every node with inputs: it closes, and switches to its formula (the chain up to it, all that is above it).
    folds: before.length + refs.length + branches.length > 0,
    startOpen: true,
    formula: ctx.formulas !== false && before.length + refs.length + branches.length > 0 ? <ChainFormula r={upTo} ctx={ctx} /> : undefined,
  }
}

/** A chain's steps as nodes, each with the one before it as its input: the last step's node. */
export function chainNode<L>(r: ChainResult<L>, ctx: ViewContext<L>, key: string): ViewNode {
  let prev: ViewNode | undefined
  r.steps.forEach((s, n) => {
    const upTo: ChainResult<L> = { chain: { ...r.chain, steps: r.chain.steps.slice(0, n + 1) }, steps: r.steps.slice(0, n + 1), value: s.value, unit: s.unit }
    prev = stepNode(s, ctx, `${key}.${n}`, upTo, prev)
  })
  if (!prev) throw new Error(`chainNode: "${key}" has no steps`)
  return prev
}

/**
 * A titled chain (a tree, a case, a calculation used where another uses its value) as a node: its last step, named
 * by the chain. No card of its own that would only pass the last step's value on: the step's value is the chain's,
 * written once. The step keeps its chip, body and controls; the chain gives the title and description (else the
 * step's own), the formula (the whole chain) and whether it starts closed (a reused one does, unless the view lists it).
 */
function chainCard<L>(b: ChainResult<L>, ctx: ViewContext<L>, key: string, reused: boolean, card: Partial<ViewNode['card']> = {}, symbol?: string): ViewNode {
  const offered = ctx.formulas !== false
  const last = chainNode(b, ctx, `${key}.c`)
  const joins = last.inputs.length > 0
  return {
    ...last,
    key: b.chain.id ? `${key}:${b.chain.id}` : key,
    card: {
      ...last.card,
      title: b.chain.title !== undefined ? ctx.label(b.chain.title) : last.card.title,
      description: b.chain.description !== undefined ? ctx.label(b.chain.description) : last.card.description,
      ...card,
    },
    out: ctx.format(b.value, b.unit),
    folds: joins,
    startOpen: !startsFolded(ctx.folds, b.chain.id, reused),
    formula: offered && joins ? <ChainFormula r={b} ctx={ctx} symbol={symbol} /> : undefined,
    startFormula: offered && joins && b.chain.display === 'formula',
    ...labels(ctx),
  }
}
/** A whole tree as a node: its steps joined in its card, the tree's value. `corner`: it is an operation on the value before it. */
export function treeNode<L>(result: TreeResult<L>, ctx: ViewContext<L>, { startCollapsed, corner }: { startCollapsed?: boolean; corner?: string } = {}): ViewNode {
  const tree = result.tree
  return {
    ...chainCard(
      result,
      ctx,
      tree.id,
      false,
      {
        title: ctx.label(tree.titleOff && anyOff(result) ? tree.titleOff : tree.title),
        links: ctx.treeLinks?.(tree.id),
        ...(corner !== undefined && { corner, value: false }),
      },
      tree.symbol,
    ),
    startOpen: !startCollapsed && !startsFolded(ctx.folds, tree.id, false),
    def: tree.id,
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
  return (
    <Box sx={{ width: '100%' }}>
      <NodeTree root={treeNode(result, ctx, { startCollapsed, corner })} />
      {/* The tree's value: on the line out of its card, with no arrow into nothing. */}
      {!hideResult && (
        <Box sx={column}>
          <Connector label={ctx.format(result.value, result.unit)} head={false} between={!!corner} />
        </Box>
      )}
    </Box>
  )
}