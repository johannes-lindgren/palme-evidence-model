import type { ReactNode } from 'react'
import { Box, Paper, Typography } from '@mui/material'
import { DisplayToggle } from './DisplayToggle'
import { OnOffToggle } from './OnOffToggle'
import { InputsArrow } from './InputsButton'

const noop = () => {}

/** The inputs button, as drawn on the arrow into every box that has inputs to show or hide: folded, at its tail. */
export const InputsSample = ({ label }: { label: string }) => <InputsArrow toggle={{ open: false, set: noop, label }} />
/** The formula button, as drawn on every box that offers its calculation as a formula. */
export const FormulaSample = ({ label }: { label: string }) => <DisplayToggle formula={{ on: false, set: noop, label }} />
/** The on/off switch, as drawn on every box that can be left out of the calculation. */
export const SwitchSample = ({ labels }: { labels: { on: string; off: string } }) => <OnOffToggle on onChange={noop} labels={labels} />

/**
 * The key to a box's controls: each control drawn as it is on the boxes (the same components, so they always
 * look alike), with what it does. The samples are pictures, not buttons: they do nothing when clicked.
 */
export function ControlsLegend({ title, intro, rows, sx }: { title: ReactNode; /** A line under the title, before the controls. */ intro?: ReactNode; rows: { sample: ReactNode; text: ReactNode }[]; sx?: object }) {
  return (
    // Marked for checks over a whole view: the key to the boxes, not a box of the calculation.
    <Paper component="aside" variant="outlined" data-calc-legend sx={{ px: 1.5, py: 1, ...sx }}>
      <Typography variant="body2" sx={{ fontWeight: 700, mb: 0.5 }}>
        {title}
      </Typography>
      {intro && (
        <Typography variant="body2" sx={{ mb: 0.5 }}>
          {intro}
        </Typography>
      )}
      <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
        {rows.map((r, i) => (
          <Box component="li" key={i} sx={{ display: 'flex', alignItems: 'center', gap: 1.25, py: 0.5 }}>
            <Box aria-hidden sx={{ width: 48, flexShrink: 0, display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 26, pointerEvents: 'none', '& > *': { mt: '0 !important' } }}>
              {r.sample}
            </Box>
            <Typography variant="body2" sx={{ lineHeight: 1.35 }}>
              {r.text}
            </Typography>
          </Box>
        ))}
      </Box>
    </Paper>
  )
}
