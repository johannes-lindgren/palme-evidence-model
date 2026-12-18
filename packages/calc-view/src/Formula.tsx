import type { ReactNode } from 'react'
import { Box, Typography } from '@mui/material'
import katex from 'katex'
import 'katex/dist/katex.min.css'

/** LaTeX drawn with KaTeX, inline. Bad LaTeX is shown in red rather than thrown. */
export function Tex({ latex, display }: { latex: string; /** Full-size fractions, on a line of their own. */ display?: boolean }) {
  return <Box component="span" dangerouslySetInnerHTML={{ __html: katex.renderToString(latex, { throwOnError: false, displayMode: display }) }} />
}

/**
 * One formula, drawn the same for a chain and a graph node: the formula in symbols, under it what each symbol
 * stands for. What it comes to is on the value badge right under it. It sits straight on its card.
 */
export function FormulaBody({ latex, rows, where }: { latex: string; rows: { key: string; symbol: ReactNode; meaning: ReactNode; /** A button that goes to the symbol's box, after the meaning. */ go?: ReactNode; /** The symbol is a list of data (a vector), not a number or a box. */ data?: boolean }[]; where?: string }) {
  return (
    <Box sx={{ textAlign: 'center', py: 0.5 }}>
      <Box sx={{ overflowX: 'auto', overflowY: 'hidden', '& .katex-display': { my: 0.5 } }}>
        <Tex latex={latex} display />
      </Box>
      {rows.length > 0 && (
        // Centred under the formula, as the formula is (Johannes, 18 Dec 2026): each symbol with what it stands for on
        // a centred line of its own, which wraps in a narrow box.
        <Box data-formula-where sx={{ textAlign: 'center', mt: 1 }}>
          <Typography variant="caption" color="text.secondary" component="div">
            {where ?? 'where'}
          </Typography>
          {rows.map((row) => (
            // Marked for checks over a whole view: each row is a number to type in, a link to its box, or a list of data.
            <Box key={row.key} data-formula-row={row.data ? 'data' : 'value'} sx={{ mt: 0.25 }}>
              <Box component="span" sx={{ mr: 1 }}>{row.symbol}</Box>
              {/* On the symbol's line: what it holds is written inline, however it is drawn. */}
              <Box component="span" sx={{ '& > *': { display: 'inline' } }}>
                {row.meaning}
              </Box>
              {row.go}
            </Box>
          ))}
        </Box>
      )}
    </Box>
  )
}
