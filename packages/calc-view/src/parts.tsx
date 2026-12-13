import type { KeyboardEvent, ReactNode } from 'react'
import { Box, Paper, Typography } from '@mui/material'
import { cornerSx, Level, useNest } from './nest'

const VALUE_HEIGHT = 28
const OP_HEIGHT = 24

/** A value: what comes out of a box. A solid badge, set half over the bottom edge of the box it comes out of. */
export function ValueBadge({ children, straddle = true }: { children: ReactNode; straddle?: boolean }) {
  return (
    <Typography
      component="div"
      sx={{
        position: 'relative',
        zIndex: 1,
        boxSizing: 'border-box',
        height: VALUE_HEIGHT,
        display: 'flex',
        alignItems: 'center',
        width: 'fit-content',
        mx: 'auto',
        ...(straddle && { mt: `-${VALUE_HEIGHT / 2}px` }),
        px: { xs: 0.75, sm: 1.25 },
        border: 1,
        borderColor: 'text.secondary',
        borderRadius: 1,
        bgcolor: 'background.paper',
        fontWeight: 700,
        fontSize: { xs: '0.85rem', sm: '0.95rem' },
        whiteSpace: 'nowrap',
      }}
    >
      {children}
    </Typography>
  )
}

/** An operation: what a box does to the value coming in (× 483, ÷ 36, min). A solid grey pill, set half over the top edge where the arrow comes in. */
export function OpChip({ children, straddle = true }: { children: ReactNode; straddle?: boolean }) {
  return (
    <Typography
      component="div"
      sx={(t) => ({
        position: 'relative',
        zIndex: 1,
        boxSizing: 'border-box',
        height: OP_HEIGHT,
        display: 'flex',
        alignItems: 'center',
        width: 'fit-content',
        mx: 'auto',
        ...(straddle && { mb: `-${OP_HEIGHT / 2}px` }),
        px: 1.25,
        borderRadius: OP_HEIGHT / 2 + 'px',
        bgcolor: t.palette.grey[300],
        color: 'text.primary',
        fontWeight: 700,
        fontSize: { xs: '0.85rem', sm: '0.95rem' },
        whiteSpace: 'nowrap',
      })}
    >
      {children}
    </Typography>
  )
}

/**
 * What the two marks mean: the grey pill is an operation, the outlined badge a value. In a box of its own,
 * apart from the trees, one entry under the other.
 */
export function ValueLegend({ op, value }: { op: { example: string; text: ReactNode }; value: { example: string; text: ReactNode } }) {
  // One entry per row: the mark in the left column (centred, so both marks line up), its meaning to the right.
  return (
    <Paper
      variant="outlined"
      sx={{ display: 'grid', gridTemplateColumns: 'auto auto', alignItems: 'center', justifyItems: 'start', columnGap: 1.5, rowGap: 1, width: 'fit-content', maxWidth: '100%', px: 1.5, py: 1, mb: 3 }}
    >
      <Box sx={{ justifySelf: 'center' }}>
        <OpChip straddle={false}>{op.example}</OpChip>
      </Box>
      <Typography variant="body2" color="text.secondary">
        {op.text}
      </Typography>
      <Box sx={{ justifySelf: 'center' }}>
        <ValueBadge straddle={false}>{value.example}</ValueBadge>
      </Box>
      <Typography variant="body2" color="text.secondary">
        {value.text}
      </Typography>
    </Paper>
  )
}

/** How far the top of a box moves down to make room for the lower half of its operation. */
export const OP_ROOM = OP_HEIGHT / 2
/** How much of a value badge lies inside the box above it. */
export const VALUE_ROOM = VALUE_HEIGHT / 2

/**
 * Vertical line with an arrow. With a label, the value that comes out of the box above: its badge
 * sits half over that box's bottom edge, and the line runs on from it.
 */
export function Connector({ label, head = true }: { label?: ReactNode; head?: boolean }) {
  const line = { width: 2, height: label ? 24 : 28, bgcolor: 'text.secondary' }
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      {label ? <ValueBadge>{label}</ValueBadge> : <Box sx={line} />}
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
