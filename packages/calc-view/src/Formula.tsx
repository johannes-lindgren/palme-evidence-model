import { Box, Paper, Typography } from '@mui/material'
import katex from 'katex'
import 'katex/dist/katex.min.css'
import { formulaOf, symbolsFor, toLatex, variablesOf, varKey, type ChainResult, type Var, type Vector } from '@repo/calc'
import type { ViewContext } from './CalcView'
import { VectorInfo } from './VectorInfo'
import { texNumber } from './tex'
import { useNest } from './nest'
import { RefLink } from './RefLink'

/** LaTeX drawn with KaTeX, inline. Bad LaTeX is shown in red rather than thrown. */
export function Tex({ latex, display }: { latex: string; /** Full-size fractions, on a line of their own. */ display?: boolean }) {
  return <Box component="span" dangerouslySetInnerHTML={{ __html: katex.renderToString(latex, { throwOnError: false, displayMode: display }) }} />
}

const defaultNumber = (x: number) => (Number.isInteger(x) ? x : Number(x.toPrecision(3))).toLocaleString('en-GB')

/**
 * A chain as one formula instead of boxes: the formula in symbols, under it what each symbol stands for
 * (an input with its value, or another tree with its result), and last what the formula comes to.
 */
export function ChainFormula<L>({ r, ctx, symbol }: { r: ChainResult<L>; ctx: ViewContext<L>; /** The chain's own symbol, for the left of the formula. */ symbol?: string }) {
  const nest = useNest('background.paper')
  const expr = formulaOf(r)
  const vars = variablesOf(expr)
  const symbols = symbolsFor(vars, r.chain.symbols)
  const number = (x: number) => texNumber((ctx.formulaNumber ?? defaultNumber)(x))
  const left = symbol ? `${symbol} = ` : ''
  const inSymbols = left + toLatex(expr, { variable: (v) => symbols.get(varKey(v))!, number })
  // The result as the app writes it everywhere else (14,000 handguns), so the two never disagree.
  const result = ctx.format(r.value, r.unit).replace(/\u00a0/g, ' ').replace(/[\\^~]/g, '').replace(/[{}$&#_%]/g, '\\$&')
  return (
    <Paper variant="outlined" sx={{ textAlign: 'center', bgcolor: nest.bg, px: { xs: 1, sm: 1.5 }, py: 1 }}>
      <Box sx={{ overflowX: 'auto', overflowY: 'hidden', '& .katex-display': { my: 0.5 } }}>
        <Tex latex={inSymbols} display />
      </Box>
      {vars.length > 0 && (
        <Box sx={{ textAlign: 'left', mt: 1 }}>
          <Typography variant="caption" color="text.secondary" component="div">
            {ctx.formulaWhere ?? 'where'}
          </Typography>
          {vars.map((v) => (
            <Box key={varKey(v)} sx={{ display: 'flex', gap: 1, alignItems: 'baseline' }}>
              <Box sx={{ minWidth: 40, flexShrink: 0, textAlign: 'right' }}>
                {v.source === 'ref' ? (
                  <RefLink id={v.id} ctx={ctx}>
                    <Tex latex={symbols.get(varKey(v))!} />
                  </RefLink>
                ) : (
                  <Tex latex={symbols.get(varKey(v))!} />
                )}
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <VarMeaning v={v} ctx={ctx} />
              </Box>
            </Box>
          ))}
        </Box>
      )}
      {/* Last, what it comes to. */}
      <Box sx={{ textAlign: 'left', mt: 1, overflowX: 'auto', overflowY: 'hidden' }}>
        <Tex latex={`${symbol ? `${symbol} ` : ''}\\approx \\text{${result}}`} />
      </Box>
    </Paper>
  )
}

/** What a symbol stands for: an input as the app writes it, or another tree's title and result. */
function VarMeaning<L>({ v, ctx }: { v: Var; ctx: ViewContext<L> }) {
  if (v.source === 'input' && v.title !== undefined)
    return (
      <Typography variant="caption" color="text.secondary" component="div" sx={{ lineHeight: 1.5 }}>
        {ctx.label(v.title as L)}: {ctx.editValue ? ctx.editValue(v.id) : <b>{ctx.format(v.value, '')}</b>}
      </Typography>
    )
  if (v.source === 'input' && ctx.inputs) return <>{ctx.inputs([v.id])}</>
  if (v.source === 'vector' && v.vector) return <VectorInfo v={v.vector as Vector<L>} ctx={ctx} />
  const title = v.title !== undefined ? ctx.label(v.title as L) : v.id
  const value = v.unit !== undefined ? ctx.format(v.value, v.unit) : String(v.value)
  return (
    <Typography variant="caption" color="text.secondary" component="div" sx={{ lineHeight: 1.5 }}>
      {v.source === 'ref' ? (
        <RefLink id={v.id} ctx={ctx}>
          {title}
        </RefLink>
      ) : (
        title
      )}
      : <b>{value}</b>
    </Typography>
  )
}
