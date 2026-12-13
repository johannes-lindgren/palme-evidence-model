import type { ReactNode } from 'react'
import { Box } from '@mui/material'
import type { Block } from './CalcView'
import { ArrowHead, ValueBadge } from './parts'

/** The narrowest a branch of a fork may be, in pixels; below this the fork scrolls sideways. */
export const FORK_MIN_WIDTH = 170

/**
 * Independent pieces side by side, each with its value on the arrow under it, all joining in one box
 * below (e.g. a Π that multiplies them). Unlike a column, the order of the branches means nothing.
 */
export function Fork({ branches, join }: { branches: Block[]; join: ReactNode }) {
  return (
    <Box sx={{ width: '100%', overflowX: 'auto' }}>
      <Box sx={{ minWidth: branches.length * FORK_MIN_WIDTH }}>
        <Box sx={{ display: 'flex', gap: { xs: 0.75, sm: 1.25 }, alignItems: 'stretch' }}>
          {branches.map((b, n) => (
            <Box key={n} sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <Box sx={{ width: '100%', display: 'flex', alignItems: 'flex-start' }}>{b.node}</Box>
              {/* The value on its own box's bottom edge; a shorter branch's line then runs down to the row's arrows. */}
              {b.out && <ValueBadge label={b.out} />}
              <Box data-fork-line sx={{ flex: 1, minHeight: 22, width: 2, bgcolor: 'text.secondary' }} />
              <ArrowHead />
            </Box>
          ))}
        </Box>
        {join}
      </Box>
    </Box>
  )
}
