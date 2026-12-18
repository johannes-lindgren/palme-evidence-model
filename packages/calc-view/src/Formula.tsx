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
export function FormulaBody({ latex, rows, where }: { latex: string; rows: { key: string; symbol: ReactNode; meaning: ReactNode; /** The symbol is a list of data (a vector), not a number or a box. */ data?: boolean }[]; where?: string }) {
  return (
    <Box sx={{ textAlign: 'center', py: 0.5 }}>
      <Box sx={{ overflowX: 'auto', overflowY: 'hidden', '& .katex-display': { my: 0.5 } }}>
        <Tex latex={latex} display />
      </Box>
      {rows.length > 0 && (
        // Centred under the formula as one block (Johannes, 18 Dec 2026), its rows still lined up on the left inside it.
        <Box data-formula-where sx={{ textAlign: 'left', mt: 1, width: 'fit-content', maxWidth: '100%', mx: 'auto' }}>
          <Typography variant="caption" color="text.secondary" component="div">
            {where ?? 'where'}
          </Typography>
          {rows.map((row) => (
            // Marked for checks over a whole view: each row is a number to type in, a link to its box, or a list of data.
            <Box key={row.key} data-formula-row={row.data ? 'data' : 'value'} sx={{ display: 'flex', gap: 1, alignItems: 'baseline' }}>
              <Box sx={{ minWidth: 40, flexShrink: 0, textAlign: 'right' }}>{row.symbol}</Box>
              <Box sx={{ minWidth: 0 }}>{row.meaning}</Box>
            </Box>
          ))}
        </Box>
      )}
    </Box>
  )
}
