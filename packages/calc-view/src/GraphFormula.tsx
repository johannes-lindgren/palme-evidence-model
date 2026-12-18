import { Box, Typography } from '@mui/material'
import { graphExpr, graphSymbols, toLatex, type GraphResult } from '@repo/calc'
import type { GraphViewContext } from './GraphView'
import { FormulaBody, Tex } from './Formula'
import { RefLink } from './RefLink'

/**
 * A graph node as one formula instead of its boxes: its operation over its inputs from the formula AST (graphExpr),
 * each input by its symbol (p, F, W, or a, b, c), drawn like every other formula. Every symbol stands for another box
 * (an input of this one), so every symbol is the link that opens it, as in a chain's formula. `keyOf`: the key of
 * that box in this drawing (its node's id, unless the node is drawn in two places).
 */
export function GraphFormula<L>({ r, ctx, keyOf = (x) => x.node.id }: { r: GraphResult<L>; ctx: GraphViewContext<L>; keyOf?: (x: GraphResult<L>) => string }) {
  const expr = graphExpr(r)
  return (
    <FormulaBody
      latex={toLatex(expr, { variable: (v) => v.symbol! })}
      where={ctx.formulaWhere}
      rows={graphSymbols(r).map(({ symbol, input: x, into }) => ({
        key: keyOf(x),
        symbol: <Tex latex={symbol} />,
        meaning: (
          <Typography variant="caption" color="text.secondary" component="div" sx={{ lineHeight: 1.5 }}>
            {x.node.title !== undefined ? ctx.label(x.node.title) : x.node.id}: <Box component="span" sx={{ whiteSpace: 'nowrap' }}>
              <b>{!x.ok && ctx.passedOn ? ctx.passedOn(x.error) : ctx.format(x, into)}</b>
              {/* Goes to its box; kept on the line with the value. */}
              <RefLink id={keyOf(x)} ctx={{ refLabel: ctx.refLabel }} />
            </Box>
          </Typography>
        ),
      }))}
    />
  )
}
