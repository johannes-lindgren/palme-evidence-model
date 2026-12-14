import { Box, Paper, Typography } from '@mui/material'
import type { GraphResult } from '@repo/calc'
import type { GraphViewContext } from './GraphView'
import { Tex } from './Formula'
import { useNest } from './nest'

/** The symbol of a node's n-th input: a, b, c, … */
const letter = (n: number) => String.fromCharCode(97 + n)

/** A graph operation in symbols, one letter per input, in the order of its inputs. */
export function graphLatex(op: NonNullable<GraphResult<unknown>['node']['op']>, k: number): string {
  const s = Array.from({ length: k }, (_, n) => letter(n))
  switch (op) {
    case 'sum':
      return s.join(' + ')
    case 'product':
      return s.join(' \\cdot ')
    case 'ratio':
      return `\\frac{${s[0]}}{${s[1]}}`
    case 'normalise': {
      // The weights multiplied, as a share of themselves plus the rest (the last input).
      const w = s.slice(0, -1).join(' \\cdot ')
      return `\\frac{${w}}{${w} + ${s[k - 1]}}`
    }
  }
}

/**
 * A graph node as one formula instead of its boxes: its operation over its inputs in symbols, under it
 * what each symbol stands for (the input's title and value), and last what it comes to.
 */
export function GraphFormula<L>({ r, ctx }: { r: GraphResult<L>; ctx: GraphViewContext<L> }) {
  const nest = useNest('background.paper')
  const op = r.node.op!
  // The value as the tree writes it, so the two never disagree.
  const result = ctx.format(r).replace(/ /g, ' ').replace(/[\\^~]/g, '').replace(/[{}$&#_%]/g, '\\$&')
  return (
    <Paper variant="outlined" sx={{ textAlign: 'center', bgcolor: nest.bg, px: { xs: 1, sm: 1.5 }, py: 1 }}>
      <Box sx={{ overflowX: 'auto', overflowY: 'hidden', '& .katex-display': { my: 0.5 } }}>
        <Tex latex={graphLatex(op, r.inputs.length)} display />
      </Box>
      <Box sx={{ textAlign: 'left', mt: 1 }}>
        <Typography variant="caption" color="text.secondary" component="div">
          {ctx.formulaWhere ?? 'where'}
        </Typography>
        {r.inputs.map((x, n) => (
          <Box key={x.node.id} sx={{ display: 'flex', gap: 1, alignItems: 'baseline' }}>
            <Box sx={{ minWidth: 24, flexShrink: 0, textAlign: 'right' }}>
              <Tex latex={letter(n)} />
            </Box>
            <Typography variant="caption" color="text.secondary" component="div" sx={{ lineHeight: 1.5, minWidth: 0 }}>
              {x.node.title !== undefined ? ctx.label(x.node.title) : x.node.id}: <b>{ctx.format(x, r)}</b>
            </Typography>
          </Box>
        ))}
      </Box>
      <Box sx={{ textAlign: 'left', mt: 1 }}>
        <Tex latex={`\\approx \\text{${result}}`} />
      </Box>
    </Paper>
  )
}
