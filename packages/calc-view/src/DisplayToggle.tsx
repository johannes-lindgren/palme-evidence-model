import type { MouseEvent, ReactNode } from 'react'
import { Box, ButtonBase } from '@mui/material'

/** How a box is shown: closed (the card alone), its boxes (what it is made of), or its formula. */
export type ViewMode = 'closed' | 'boxes' | 'formula'

/**
 * A small three-part switch in a node's top right corner: closed (one box), expanded (two boxes and an arrow) or
 * its expression (Σ). All three are always shown, the current one highlighted, so each icon always means the same
 * thing. Switching only changes how the node is drawn, never the model.
 */
export function DisplayToggle({
  mode,
  onChange,
  labels,
}: {
  mode: ViewMode
  onChange: (mode: ViewMode) => void
  /** What each part does: close it, show it as boxes, show it as a formula. */
  labels: Record<ViewMode, string>
}) {
  const icon = { width: 14, height: 14, fill: 'none', stroke: 'currentColor', strokeWidth: 1.5 }
  const icons: Record<ViewMode, ReactNode> = {
    closed: (
      <Box component="svg" viewBox="0 0 16 16" sx={icon}>
        <rect x="3" y="5" width="10" height="6" rx="1" />
      </Box>
    ),
    boxes: (
      <Box component="svg" viewBox="0 0 16 16" sx={icon}>
        <rect x="4" y="1" width="8" height="3.5" rx="0.8" />
        <rect x="4" y="11.5" width="8" height="3.5" rx="0.8" />
        <path d="M8,4.5 V11.5" />
      </Box>
    ),
    formula: (
      <Box component="span" sx={{ fontFamily: 'KaTeX_Main, Times New Roman, serif', fontSize: 15, lineHeight: 1 }}>
        Σ
      </Box>
    ),
  }
  return (
    <Box sx={{ display: 'flex', border: 1, borderColor: 'divider', borderRadius: 1, overflow: 'hidden', mt: '3px' }}>
      {(['closed', 'boxes', 'formula'] as const).map((m) => (
        <ButtonBase
          key={m}
          aria-pressed={mode === m}
          aria-label={labels[m]}
          title={labels[m]}
          onClick={(e: MouseEvent) => {
            e.stopPropagation()
            if (mode !== m) onChange(m)
          }}
          sx={{
            width: 22,
            height: 20,
            color: mode === m ? 'primary.main' : 'text.secondary',
            bgcolor: mode === m ? 'action.selected' : 'transparent',
            '&:hover': { bgcolor: mode === m ? 'action.selected' : 'action.hover' },
          }}
        >
          {icons[m]}
        </ButtonBase>
      ))}
    </Box>
  )
}
