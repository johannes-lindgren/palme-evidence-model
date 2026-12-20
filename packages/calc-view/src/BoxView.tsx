import { Fragment, type ReactNode } from 'react'
import { Box, Typography } from '@mui/material'
import { chipLatex, failed, paramsOf, resolve, toLatex, vectorInputs, type ChainResult, type Expr, type Resolved, type ResolvedBox, type Result, type Var } from '@repo/calc'
import { FormulaBody, Tex } from './Formula'
import { RefLink } from './RefLink'
import { texNumber } from './tex'
import { VectorInfo } from './VectorInfo'
import { passedOn, type ViewNode } from './view-node'
import { GraphOpChip, offStyle, startsFolded, written, type ViewContext } from './CalcView'
import { makeFormat } from '@repo/format'

/**
 * A resolved calculation drawn as boxes: one box per named value (see resolve in @repo/calc), its inputs the boxes of
 * the values it uses, drawn above it. A value it is given, a parameter or a list of data, is a box too: where the
 * arrows end, and where its number is typed in (a formula writes the same number out under it). Boxes and formulas
 * both read only the resolved data, so they split in the same places.
 */

const defaultNumber = makeFormat('en').sig3

const x: Var = { kind: 'var', source: 'input', id: 'x', symbol: 'x' }
/** An operator's sign on a chip, written by the formula writer from the operator applied to x, so it reads as the formulas do. */
const signOf = (e: Expr) => toLatex(e, { variable: (v) => v.symbol ?? v.id })
const OP_LATEX: Partial<Record<string, string>> = {
  average: '\\bar{x}',
  min: '\\min',
  max: '\\max',
  square: signOf({ kind: 'square', x }),
  sqrt: signOf({ kind: 'sqrt', x }),
  power: signOf({ kind: 'pow', x, exp: { kind: 'var', source: 'input', id: 'n', symbol: 'n' } }),
  oneMinus: signOf({ kind: 'oneMinus', x }),
}

/**
 * The chip on a box's corner: an operator's sign; none for a value. A division says what is divided by what (see
 * chipLatex); `number` writes a number that is part of it. A box with a formula of its own, not a standard operator,
 * shows a plain lowercase f, whatever the box is called: what it does to its inputs is its formula, one press away.
 */
export function BoxChip({ box, number }: { box: ResolvedBox; number?: (x: number) => string }) {
  const chip = box.chip
  if (chip.kind === 'value') return null
  if (chip.kind === 'fn') return <Tex latex="f" />
  // A product of one input and a constant says what it is multiplied by (× √(π/2)), as a division does.
  const product = chip.op === 'product' ? chipLatex(box.expr, number) : undefined
  if ((chip.op === 'product' && !product) || chip.op === 'sum' || chip.op === 'share') return <GraphOpChip op={chip.op} />
  const latex = product ?? (chip.op === 'beta' || chip.op === 'normal' || chip.op === 'divide' ? chipLatex(box.expr, number) : OP_LATEX[chip.op])
  return latex ? (
    <Box component="span" sx={{ fontSize: '1rem' }}>
      <Tex latex={latex} />
    </Box>
  ) : null
}

/** The variable with this key in an expression. */
function findVar(e: Expr, key: string): Var | undefined {
  let found: Var | undefined
  const walk = (x: unknown) => {
    if (found || !x || typeof x !== 'object') return
    const v = x as Var
    if (v.kind === 'var' && `${v.source}:${v.id}` === key) found = v
    else Object.values(x).forEach(walk)
  }
  walk(e)
  return found
}

const refId = (key: string) => (key.startsWith('ref:') ? key.slice(4) : undefined)

/** A box's formula: its own expression over its inputs' symbols, and what each symbol stands for. A box with no symbol of its own whose formula is not a standard operator: f = …. */
export function BoxFormula<L>({ res, box, ctx, symbol }: { res: Resolved<L>; box: ResolvedBox; ctx: ViewContext<L>; /** The left of the formula, when the box has no symbol of its own. */ symbol?: string }) {
  const number = (x: number) => texNumber((ctx.formulaNumber ?? defaultNumber)(x))
  const sym = (v: Var) => box.symbols[`${v.source}:${v.id}`] ?? v.id
  const name = box.symbol ?? symbol ?? (box.chip.kind === 'fn' ? 'f' : undefined)
  const left = name ? `${name} = ` : ''
  const latex = left + toLatex(box.expr, { variable: sym, number })
  const varOf = (key: string) => findVar(box.expr, key)
  return (
    <FormulaBody
      latex={latex}
      where={ctx.formulaWhere}
      rows={box.inputs.map((key) => {
        const v = varOf(key)
        const s = <Tex latex={box.symbols[key]} />
        const id = refId(key)
        if (id) {
          const b = res.boxes[id]
          return {
            key,
            symbol: s,
            meaning: (
              <Typography variant="caption" color="text.secondary" component="div" sx={{ lineHeight: 1.5 }}>
                {b?.title ?? id}{' '}
                <Box component="span" sx={{ whiteSpace: 'nowrap' }}>
                  <b>{written(ctx, b?.value ?? v?.value, b?.unit ?? '', true)}</b>
                  {/* Goes to its box; kept on the line with the value. */}
                  <RefLink id={id} ctx={ctx} />
                </Box>
              </Typography>
            ),
          }
        }
        if (key.startsWith('vector:')) return { key, symbol: s, data: true, meaning: <VectorInfo v={res.vectors[key.slice(7)]} ctx={ctx} /> }
        const input = key.slice(6)
        // A parameter with a meaning of its own here (x and n of a count): that, and its value.
        const meaning =
          typeof v?.title === 'string' ? (
            <Typography variant="caption" color="text.secondary" component="div" sx={{ lineHeight: 1.5 }}>
              {v.title}: {ctx.editValue ? ctx.editValue(input) : <b>{written(ctx, v.value, '')}</b>}
            </Typography>
          ) : (
            ctx.inputs?.([input])
          )
        return { key, symbol: s, meaning }
      })}
    />
  )
}

/** Whether a box starts folded: a reused one does, unless the view opens it; others don't, unless the view folds them. */
const folded = <L,>(ctx: ViewContext<L>, box: ResolvedBox) => startsFolded(ctx.folds, box.id, !!box.reused)

/**
 * One box as a node of the drawing: its card (title, description, chip, its evidence controls), with what it is
 * worked out from as its inputs above it: the boxes of the named values it uses, and a box for each parameter and
 * data list it is given. A box that is nothing but a given value holds that value itself.
 */
export function boxNode<L>(res: Resolved<L>, id: string, ctx: ViewContext<L>, key: string, card: Partial<ViewNode['card']> = {}, symbol?: string): ViewNode {
  const box = res.boxes[id]
  const dependsOn = paramsOf(res, id)
  // A box that is only another named value passes nothing of its own on: it is that value's box, under its own name.
  const only = box.chip.kind === 'value' && box.inputs.length === 1 ? refId(box.inputs[0]) : undefined
  if (only && res.boxes[only]) {
    const inner = boxNode(res, only, ctx, key, {}, symbol)
    return { ...inner, card: { ...inner.card, ...(box.title && { title: box.title }), ...(box.description && { description: box.description }), ...card }, def: box.id }
  }
  const lists = box.inputs.filter((k) => k.startsWith('vector:')).map((k) => res.vectors[k.slice(7)])
  const params = box.inputs.filter((k) => k.startsWith('input:')).map((k) => k.slice(6))
  // A parameter with a meaning of its own here (x and n of a count): its symbol, what it counts and its value, editable.
  const titled = (id: string) => {
    const v = findVar(box.expr, `input:${id}`)
    return typeof v?.title === 'string' ? v : undefined
  }
  const given = (id: string) => {
    const v = titled(id)
    return v ? (
      <Typography key={id} variant="caption" color="text.secondary" component="div" sx={{ lineHeight: 1.5 }}>
        <Tex latex={box.symbols[`input:${id}`]} /> {v.title as string}: {ctx.editValue ? ctx.editValue(id) : <b>{written(ctx, v.value, '')}</b>}
      </Typography>
    ) : (
      ctx.inputs?.([id])
    )
  }
  // A value that is given (a parameter, a list of data) is where the arrows end: a box of its own above the operation
  // that reads it. Only a box that is nothing but that value holds it itself.
  const isValue = box.chip.kind === 'value'
  const leaf = (k: string, body: ReactNode, value?: Result, field?: ReactNode): ViewNode => ({
    key: `${key}/${k}`,
    card: { value: true, body },
    inputs: [],
    out: field ?? (value && written(ctx, value, '')),
    // Its number is typed in on its badge.
    editable: !!field,
    error: !!value && failed(value),
    folds: false,
    startOpen: true,
    // A parameter's box holds that parameter and nothing else; a data list holds the parameters its entries are.
    params: k.startsWith('input:') ? [k.slice(6)] : k.startsWith('vector:') ? vectorInputs(res.vectors[k.slice(7)]) : [],
  })
  // A parameter in a box of its own: what it is (its symbol in the formula, and its name), and its number as the box's
  // value, on the badge under it, on a line of its own: where it is typed in.
  const parameter = (id: string): ViewNode => {
    const k = `input:${id}`
    const v = findVar(box.expr, k)
    const name = typeof v?.title === 'string' ? v.title : ctx.inputLabel?.(id)
    if (name === undefined || !ctx.editValue) return leaf(k, given(id), v?.value)
    const symbol = box.symbols[k]
    return leaf(
      k,
      <Typography variant="body2" color="text.secondary" component="div" data-given={id} sx={{ lineHeight: 1.4 }}>
        {symbol && !/^x_\{\d+\}$/.test(symbol) && (
          <>
            <Tex latex={symbol} />{' '}
          </>
        )}
        {name}
      </Typography>,
      v?.value,
      ctx.editValue(id),
    )
  }
  const children = box.inputs.flatMap((k): ViewNode[] => {
    const rid = refId(k)
    if (rid) {
      if (!res.boxes[rid]) return []
      const child = boxNode(res, rid, ctx, `${key}/${rid}`)
      return [{ ...child, out: written(ctx, res.boxes[rid].value, res.boxes[rid].unit, passedOn(child)) }]
    }
    if (isValue) return []
    if (k.startsWith('vector:')) return [leaf(k, <VectorInfo v={res.vectors[k.slice(7)]} ctx={ctx} />)]
    return [parameter(k.slice(6))]
  })
  const joins = children.length > 0
  const offered = ctx.formulas !== false && box.chip.kind !== 'value'
  return {
    key,
    card: {
      title: box.title,
      description: box.description,
      corner: box.chip.kind === 'value' ? undefined : <BoxChip box={box} number={(x) => texNumber((ctx.formulaNumber ?? defaultNumber)(x))} />,
      value: box.chip.kind === 'value',
      // A value on its own holds its number; an operation's numbers are the boxes above it.
      body: isValue && (
        <>
          {lists.map((v) => (
            <VectorInfo key={v.id} v={v} ctx={ctx} />
          ))}
          {params.map((id) => (
            <Fragment key={id}>{given(id)}</Fragment>
          ))}
        </>
      ),
      // Evidence: its pencil (it opens the evidence) and switch. Any other box worked out from inputs, or that depends
      // on a parameter: a pencil that opens the box itself, with every parameter it depends on to change, those that go
      // straight into it (params, below) first.
      ...(box.evidence ? ctx.evidenceControls?.([box.evidence]) : ctx.boxControls?.(id, dependsOn, box.title ?? '', box.chip.kind !== 'value')),
      sx: offStyle(box.off),
      ...card,
    },
    inputs: children,
    out: written(ctx, box.value, box.unit, passedOn({ inputs: children })),
    error: failed(box.value),
    folds: joins,
    startOpen: !folded(ctx, box),
    formula: offered ? <BoxFormula res={res} box={box} ctx={ctx} symbol={symbol} /> : undefined,
    // The parameters written in this box, and no others: those of the boxes that go into it are theirs.
    params,
    def: box.id,
    toggleLabel: ctx.toggleLabel,
    displayLabel: ctx.displayLabel ?? ((formula: boolean) => (formula ? 'Show as boxes' : 'Show as a formula')),
  }
}

/** A chain as one formula: resolved, and its last box written out over the named values it uses. */
export function ChainFormula<L>({
  r,
  ctx,
  symbol,
  id = 'formula',
}: {
  r: ChainResult<L>
  ctx: ViewContext<L>
  /** The chain's own symbol, for the left of the formula. */
  symbol?: string
  /**
   * What its boxes are named after where the chain has no id of its own: the key the same chain's boxes are drawn
   * under (chainNode), so a link in the formula names the box drawn above it.
   */
  id?: string
}) {
  const res = resolve(r, ctx.label, r.chain.id ?? id)
  return <BoxFormula res={res} box={res.boxes[res.root]} ctx={ctx} symbol={symbol} />
}
