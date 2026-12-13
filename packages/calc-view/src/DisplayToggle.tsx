import type { MouseEvent, ReactNode } from 'react'
import { Box, ButtonBase } from '@mui/material'

/**
 * A small two-part switch in a node's top right corner: boxes (two boxes and an arrow) or a formula (Σ).
 * Both are always shown, the current one highlighted, so each icon always means the same thing.
 * Switching only changes how the node is drawn, never the model.
 */
export function DisplayToggle({
  formula,
  onChange,
  labels,
}: {
  formula: boolean
  onChange: (formula: boolean) => void
  /** What each part does: show as boxes, show as a formula. */
  labels: { boxes: string; formula: string }
}) {
  const part = (on: boolean, value: boolean, label: string, icon: ReactNode) => (
    <ButtonBase
      aria-pressed={on}
      aria-label={label}
      title={label}
      onClick={(e: MouseEvent) => {
        e.stopPropagation()
        if (!on) onChange(value)
      }}
      sx={{
        width: 22,
        height: 20,
        color: on ? 'primary.main' : 'text.secondary',
        bgcolor: on ? 'action.selected' : 'transparent',
        '&:hover': { bgcolor: on ? 'action.selected' : 'action.hover' },
      }}
    >
      {icon}
    </ButtonBase>
  )
  return (
    <Box sx={{ display: 'flex', border: 1, borderColor: 'divider', borderRadius: 1, overflow: 'hidden', mt: '3px' }}>
      {part(
        !formula,
        false,
        labels.boxes,
        <Box component="svg" viewBox="0 0 16 16" sx={{ width: 14, height: 14, fill: 'none', stroke: 'currentColor', strokeWidth: 1.5 }}>
          <rect x="4" y="1" width="8" height="3.5" rx="0.8" />
          <rect x="4" y="11.5" width="8" height="3.5" rx="0.8" />
          <path d="M8,4.5 V11.5" />
        </Box>,
      )}
      {part(
        formula,
        true,
        labels.formula,
        <Box component="span" sx={{ fontFamily: 'KaTeX_Main, Times New Roman, serif', fontSize: 15, lineHeight: 1 }}>
          Σ
        </Box>,
      )}
    </Box>
  )
}
