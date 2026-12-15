import type { MouseEvent } from 'react'
import { Box, ButtonBase, Tooltip } from '@mui/material'

/**
 * A small on/off button in a node's corner, like a checkbox with a power symbol (a circle open at the top, a short
 * line through the gap): green when the evidence is counted, muted grey when it is not (it then counts as ×1).
 * Unlike the inputs and formula buttons, this one changes the calculation.
 */
export function OnOffToggle({
  on,
  onChange,
  labels,
}: {
  on: boolean
  onChange: (on: boolean) => void
  /** What clicking does: take the evidence into account (when off), or dismiss it (when on); its label and tooltip. */
  labels: { on: string; off: string }
}) {
  const label = on ? labels.off : labels.on
  return (
    <Tooltip title={label} arrow>
      <ButtonBase
        data-button="evidence"
        aria-pressed={on}
        aria-label={label}
        onClick={(e: MouseEvent) => {
          e.stopPropagation()
          onChange(!on)
        }}
        sx={{
          width: 22,
          height: 22,
          borderRadius: 1,
          color: on ? 'success.main' : 'text.disabled',
          '&:hover': { bgcolor: 'action.hover', color: on ? 'success.dark' : 'text.secondary' },
        }}
      >
        <Box component="svg" viewBox="0 0 16 16" sx={{ width: 15, height: 15, fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round' }}>
          <path d="M5,3.9 A5.2,5.2 0 1 0 11,3.9" />
          <path d="M8,1.8 V7.6" />
        </Box>
      </ButtonBase>
    </Tooltip>
  )
}
