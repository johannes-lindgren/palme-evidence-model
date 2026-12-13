import type { MouseEvent } from 'react'
import { Box, IconButton } from '@mui/material'

/**
 * A small button in a node's top right corner that draws the node as a formula (Σ) or as boxes
 * (three stacked boxes). Switching only changes how the node is drawn, never the model.
 */
export function DisplayToggle({ formula, onToggle, label }: { formula: boolean; onToggle: () => void; /** Says what a click does. */ label: string }) {
  const click = (e: MouseEvent) => {
    e.stopPropagation()
    onToggle()
  }
  return (
    <IconButton size="small" onClick={click} aria-pressed={formula} aria-label={label} title={label} sx={{ width: 26, height: 26 }}>
      {formula ? (
        <Box component="svg" viewBox="0 0 16 16" sx={{ width: 16, height: 16, fill: 'none', stroke: 'currentColor', strokeWidth: 1.5 }}>
          <rect x="4" y="1" width="8" height="3.5" rx="0.8" />
          <rect x="4" y="11.5" width="8" height="3.5" rx="0.8" />
          <path d="M8,4.5 V11.5" />
        </Box>
      ) : (
        <Box component="span" sx={{ fontFamily: 'KaTeX_Main, Times New Roman, serif', fontSize: 17, lineHeight: 1, width: 16, textAlign: 'center' }}>
          Σ
        </Box>
      )}
    </IconButton>
  )
}
