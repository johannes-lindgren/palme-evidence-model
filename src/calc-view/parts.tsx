import type { KeyboardEvent, ReactNode } from 'react'
import { Box, Paper, Typography } from '@mui/material'
import { cornerSx, Level, useNest } from './nest'

/**
 * Vertical line with an arrow, optionally with the number that sits on it. Without a head it ends at
 * the number: a result that goes nowhere further.
 */
export function Connector({ label, head = true }: { label?: ReactNode; head?: boolean }) {
  const line = { width: 2, height: label ? 14 : 28, bgcolor: 'text.secondary' }
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <Box sx={line} />
      {label && (
        <Typography
          component="div"
          sx={{
            px: { xs: 0.75, sm: 1.25 },
            py: 0.25,
            border: 1,
            borderColor: 'text.secondary',
            borderRadius: 1,
            bgcolor: 'background.paper',
            fontWeight: 700,
            fontSize: { xs: '0.85rem', sm: '0.95rem' },
            whiteSpace: 'nowrap',
          }}
        >
          {label}
        </Typography>
      )}
      {label && head && <Box sx={line} />}
      {head && (
        <Box
          component="svg"
          viewBox="0 0 14 9"
          sx={{
            width: 14,
            height: 9,
            display: 'block',
            fill: (t) => t.palette.text.secondary,
          }}
        >
          <path d="M0,0 L14,0 L7,9 z" />
        </Box>
      )}
    </Box>
  )
}

/** Frames and boxes inside this alternate their backgrounds by depth: grey, white, grey, … */
export function NestRoot({ children }: { children: ReactNode }) {
  return <Level.Provider value={0}>{children}</Level.Provider>
}

/** A box in the tree. With onClick, the whole box is a button. A corner value (× 483, ÷36, 1 in 14,000) sits in the top left. */
export function NodeCard({ children, strong, sx, onClick, label, corner }: { children: ReactNode; strong?: boolean; sx?: object; onClick?: () => void; label?: string; corner?: ReactNode }) {
  const clickable = onClick
    ? {
        role: 'button',
        tabIndex: 0,
        'aria-label': label,
        onClick,
        onKeyDown: (e: KeyboardEvent) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            onClick()
          }
        },
      }
    : {}
  const nest = useNest('background.paper')
  return (
    <Paper
      variant="outlined"
      {...clickable}
      sx={{
        px: { xs: 1, sm: 2 },
        py: 1.25,
        width: '100%',
        bgcolor: strong ? 'action.hover' : nest.bg,
        borderWidth: strong ? 2 : 1,
        ...(corner !== undefined && corner !== null && corner !== false && { position: 'relative', px: { xs: 9, sm: 13 } }),
        ...(onClick && {
          cursor: 'pointer',
          '&:hover': { borderColor: 'primary.main' },
          '&:focus-visible': { outline: 2, outlineColor: 'primary.main' },
        }),
        ...sx,
      }}
    >
      {corner !== undefined && corner !== null && corner !== false && (
        <Box component="span" sx={cornerSx}>
          {corner}
        </Box>
      )}
      {nest.inside(children)}
    </Paper>
  )
}
