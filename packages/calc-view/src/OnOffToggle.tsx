import type { MouseEvent, ReactNode } from 'react'
import { Box, ButtonBase, Tooltip } from '@mui/material'

/**
 * A small two-part switch in a node's top right corner, like the boxes/formula switch, with the on/off symbols
 * of a power switch: on (|, counted) or off (○, counts as ×1, the identity of a product). Both parts are always shown, the current one highlighted.
 * Unlike the boxes/formula switch, this one changes the calculation.
 */
export function OnOffToggle({
  on,
  onChange,
  labels,
}: {
  on: boolean
  onChange: (on: boolean) => void
  /** What each part does, shown as its tooltip. */
  labels: { on: string; off: string }
}) {
  const part = (active: boolean, value: boolean, label: string, icon: ReactNode) => (
    <Tooltip title={label} arrow>
    <ButtonBase
      aria-pressed={active}
      aria-label={label}
      onClick={(e: MouseEvent) => {
        e.stopPropagation()
        if (!active) onChange(value)
      }}
      sx={{
        width: 22,
        height: 20,
        color: active ? 'primary.main' : 'text.secondary',
        bgcolor: active ? 'action.selected' : 'transparent',
        '&:hover': { bgcolor: active ? 'action.selected' : 'action.hover' },
      }}
    >
      {icon}
    </ButtonBase>
    </Tooltip>
  )
  return (
    <Box sx={{ display: 'flex', border: 1, borderColor: 'divider', borderRadius: 1, overflow: 'hidden', mt: '3px' }}>
      {part(
        on,
        true,
        labels.on,
        <Box component="svg" viewBox="0 0 16 16" sx={{ width: 14, height: 14, fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' }}>
          <path d="M8,2.5 V13.5" />
        </Box>,
      )}
      {part(
        !on,
        false,
        labels.off,
        <Box component="svg" viewBox="0 0 16 16" sx={{ width: 14, height: 14, fill: 'none', stroke: 'currentColor', strokeWidth: 1.6 }}>
          <circle cx="8" cy="8" r="5" />
        </Box>,
      )}
    </Box>
  )
}
