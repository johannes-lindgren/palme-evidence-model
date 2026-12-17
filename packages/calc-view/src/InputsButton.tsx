import type { MouseEvent } from 'react'
import { Box, ButtonBase } from '@mui/material'
import { ArrowHead, lineColor } from './parts'

/** The inputs button's width and height, in pixels. */
export const INPUTS_BUTTON = 18
/** The line between the button and the arrowhead, in pixels. */
const AFTER_BUTTON = 6

/** Whether a box's inputs show, how to change it, and the button's label for it. `of`: the box, for checks over a whole view. */
export interface InputsToggle {
  open: boolean
  set: (open: boolean) => void
  label: string
  of?: string
}

/**
 * The small round button on the arrow into a box that has inputs: a chevron pointing up while they are folded (it
 * opens them, above the box), turned to point down while they show (it folds them back into the box). Switching only
 * changes how the box is drawn, never the model.
 */
export function InputsButton({ open, set, label, of }: InputsToggle) {
  return (
    <ButtonBase
      data-button="inputs"
      data-inputs-of={of}
      aria-pressed={open}
      aria-label={label}
      title={label}
      onClick={(e: MouseEvent) => {
        e.stopPropagation()
        set(!open)
      }}
      sx={{
        position: 'relative',
        width: INPUTS_BUTTON,
        height: INPUTS_BUTTON,
        flexShrink: 0,
        borderRadius: '50%',
        border: '1.5px solid',
        borderColor: 'text.secondary',
        bgcolor: 'background.paper',
        color: 'text.secondary',
        '&:hover, &.Mui-focusVisible': { borderColor: 'primary.main', color: 'primary.main' },
        // A finger needs more room than the button shows.
        '&::after': { content: '""', position: 'absolute', inset: -10 },
      }}
    >
      <Chevron points={open ? 'down' : 'up'} />
    </ButtonBase>
  )
}

/**
 * The app's one chevron, 10 pixels: pointing up or down. It is turned rather than redrawn, so it swings round when it
 * changes (not with reduced motion). In the inputs button on an arrow, and on a row that opens to show more.
 */
export function Chevron({ points }: { points: 'up' | 'down' }) {
  return (
    <Box
      component="svg"
      viewBox="0 0 10 10"
      data-chevron={points}
      aria-hidden
      sx={{
        width: 10,
        height: 10,
        display: 'block',
        stroke: 'currentColor',
        strokeWidth: 1.6,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        fill: 'none',
        transform: points === 'down' ? 'rotate(180deg)' : 'none',
        transition: 'transform 200ms',
        '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
      }}
    >
      <path d="M2,6.5 L5,3.5 L8,6.5" />
    </Box>
  )
}

/**
 * The one arrow into a box with inputs, from where their arrows meet (a line of `lead` pixels first) or, folded, from
 * its button alone: the inputs button on it, when the box folds, then the arrowhead on the box (on its chip, when it
 * has one). Folded, it is a short arrow with the button at its tail; open, the same arrow with the inputs' lines
 * meeting above it, so the box stays where it was.
 */
export function InputsArrow({ toggle, lead = 0, error }: { toggle?: InputsToggle; /** The line above the button, from where the inputs' lines meet. */ lead?: number; error?: boolean }) {
  const line = (height: number) => <Box sx={{ height, width: 2, bgcolor: lineColor(error) }} />
  return (
    // Marked for checks over a whole view: the arrow into a box, and the button on it, are the one drawing's own.
    <Box data-inputs-arrow sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      {lead > 0 && line(lead)}
      {toggle && <InputsButton {...toggle} />}
      {toggle && line(AFTER_BUTTON)}
      <ArrowHead error={error} />
    </Box>
  )
}
