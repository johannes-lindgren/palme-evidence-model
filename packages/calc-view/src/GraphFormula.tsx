import { Typography } from '@mui/material'
import { graphExpr, toLatex, type GraphResult } from '@repo/calc'
import type { GraphViewContext } from './GraphView'
import { FormulaBody, Tex } from './Formula'

/**
 * A graph node as one formula instead of its boxes: its operation over its inputs from the formula AST (graphExpr),
 * each input by its symbol (p, F, W, or a, b, c), drawn like every other formula.
 */
export function GraphFormula<L>({ r, ctx }: { r: GraphResult<L>; ctx: GraphViewContext<L> }) {
  const expr = graphExpr(r)
  const symbolOf = (n: number) => r.inputs[n].node.symbol ?? String.fromCharCode(97 + n)
  return (
    <FormulaBody
      latex={toLatex(expr, { variable: (v) => v.symbol! })}
      where={ctx.formulaWhere}
      rows={r.inputs.map((x, n) => ({
        key: x.node.id,
        symbol: <Tex latex={symbolOf(n)} />,
        meaning: (
          <Typography variant="caption" color="text.secondary" component="div" sx={{ lineHeight: 1.5 }}>
            {x.node.title !== undefined ? ctx.label(x.node.title) : x.node.id}: <b>{ctx.format(x, r)}</b>
          </Typography>
        ),
      }))}
      result={ctx.format(r)}
    />
  )
}
