import type { MouseEvent, ReactNode } from 'react'
import { Box, ButtonBase } from '@mui/material'

/**
 * Two on/off buttons in one small group in a card's top right corner, each independent of the other: one shows or
 * hides the inputs coming in above the card (with their arrows), one shows or hides the card's formula. Either, both
 * or none can be on. Switching only changes how the card is drawn, never the model.
 */
export function DisplayToggle({
  inputs,
  formula,
}: {
  /** The inputs button, when the card has inputs to hide: whether they show, the change, and its label. */
  inputs?: { on: boolean; set: (on: boolean) => void; label: string }
  /** The formula button, when the card offers one. */
  formula?: { on: boolean; set: (on: boolean) => void; label: string }
}) {
  const icon = { width: 14, height: 14, fill: 'none', stroke: 'currentColor', strokeWidth: 1.5 }
  const parts: [string, NonNullable<typeof inputs>, ReactNode][] = []
  if (inputs)
    parts.push([
      'inputs',
      inputs,
      // Two boxes, an arrow from the upper into the lower: what comes in above the card.
      <Box component="svg" viewBox="0 0 16 16" sx={icon}>
        <rect x="4" y="1" width="8" height="3.5" rx="0.8" />
        <rect x="4" y="11.5" width="8" height="3.5" rx="0.8" />
        <path d="M8,4.5 V11.5" />
      </Box>,
    ])
  if (formula)
    parts.push([
      'formula',
      formula,
      <Box component="span" sx={{ fontFamily: 'KaTeX_Main, Times New Roman, serif', fontSize: 15, lineHeight: 1 }}>
        Σ
      </Box>,
    ])
  return (
    <Box sx={{ display: 'flex', border: 1, borderColor: 'divider', borderRadius: 1, overflow: 'hidden', mt: '3px' }}>
      {parts.map(([key, b, glyph]) => (
        <ButtonBase
          key={key}
          data-button={key}
          aria-pressed={b.on}
          aria-label={b.label}
          title={b.label}
          onClick={(e: MouseEvent) => {
            e.stopPropagation()
            b.set(!b.on)
          }}
          sx={{
            width: 22,
            height: 20,
            color: b.on ? 'primary.main' : 'text.secondary',
            bgcolor: b.on ? 'action.selected' : 'transparent',
            '&:hover': { bgcolor: b.on ? 'action.selected' : 'action.hover' },
          }}
        >
          {glyph}
        </ButtonBase>
      ))}
    </Box>
  )
}
