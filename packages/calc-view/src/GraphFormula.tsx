import { Typography } from '@mui/material'
import { failed, graphExpr, graphSymbols, toLatex, type GraphResult } from '@repo/calc'
import type { GraphViewContext } from './GraphView'
import { FormulaBody, Tex, ValueText } from './Formula'

/**
 * A graph node as one formula instead of its boxes: its operation over its inputs from the formula AST (graphExpr),
 * each input by its symbol (p, F, W, or a, b, c), drawn like every other formula.
 */
export function GraphFormula<L>({ r, ctx }: { r: GraphResult<L>; ctx: GraphViewContext<L> }) {
  const expr = graphExpr(r)
  return (
    <FormulaBody
      latex={toLatex(expr, { variable: (v) => v.symbol! })}
      where={ctx.formulaWhere}
      rows={graphSymbols(r).map(({ symbol, input: x, into }) => ({
        key: x.node.id,
        symbol: <Tex latex={symbol} />,
        meaning: (
          <Typography variant="caption" color="text.secondary" component="div" sx={{ lineHeight: 1.5 }}>
            {x.node.title !== undefined ? ctx.label(x.node.title) : x.node.id}: <ValueText error={failed(x)}>{ctx.format(x, into)}</ValueText>
          </Typography>
        ),
      }))}
    />
  )
}
