import { isValidElement, type ReactNode, type Ref } from 'react'
import { Box } from '@mui/material'
import type { Block } from './CalcView'
import { ArrowHead, lineColor, ValueBadge } from './parts'
import { isBareOperation } from './node'

/** The narrowest a branch of a fork may be, in pixels; below this the fork scrolls sideways. */
export const FORK_MIN_WIDTH = 135

/**
 * Independent pieces side by side, each with its value on the arrow under it, all joining in one box
 * below (e.g. a Π that multiplies them). Unlike a column, the order of the branches means nothing.
 */
/**
 * `weights`: how wide each branch is relative to the others (default all 1), e.g. a branch that is itself a fork of three.
 * `rootRef`: the fork's own element, holding its branches and its join.
 */
export function Fork({ branches, join, weights, rootRef }: { branches: Block[]; join: ReactNode; weights?: number[]; rootRef?: Ref<HTMLDivElement> }) {
  const w = (n: number) => weights?.[n] ?? 1
  // A join that is only an operation's chip: the branches' lines meet in one arrow down to it, not one arrow each onto a card.
  const bare = isValidElement(join) && isBareOperation(join.props as Parameters<typeof isBareOperation>[0])
  const last = branches.length - 1
  // Half the gap between branches, so the joining line runs across it.
  const halfGap = { xs: '-3px', sm: '-5px' }
  return (
    // Marked for checks over a whole view: a box's inputs (the branches) and the box they go into (the join).
    <Box ref={rootRef} data-fork sx={{ width: '100%', overflowX: 'auto' }}>
      <Box sx={{ minWidth: branches.reduce((a, _, n) => a + w(n), 0) * FORK_MIN_WIDTH }}>
        <Box sx={{ display: 'flex', gap: { xs: 0.75, sm: 1.25 }, alignItems: 'stretch' }}>
          {branches.map((b, n) => (
            // Never narrower than what is inside: a fork nested in a branch then gets its full width, and only the
            // outermost fork scrolls. With minWidth 0 a nested fork lost the gaps' worth and clipped its cards.
            <Box key={n} sx={{ flex: w(n), minWidth: 'min-content', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              {/* Branches are aligned at the bottom: a shorter branch gets room above it, so every branch's value sits in one
                  row, just above where they join. */}
              <Box sx={{ flex: 1 }} />
              <Box sx={{ width: '100%', display: 'flex', alignItems: 'flex-start' }}>{b.node}</Box>
              {/* The value on its own box's bottom edge. */}
              {/* A computed value (the branch ends in an operation) sits on the arrow, clear of the box. */}
              {b.out && b.between && <Box sx={{ height: 18, width: 2, bgcolor: lineColor(b.error) }} />}
              {b.out && <ValueBadge label={b.out} between={b.between} error={b.error} />}
              <Box data-fork-line sx={{ height: 22, width: 2, bgcolor: lineColor(b.error) }} />
              {bare ? (
                // One segment: an outer branch's ends at its own line's outer edge (the centre ± 1px, under the whole 2px
                // line), so the corner is square; an inner side runs on across half the gap to meet the next branch's.
                <Box sx={{ alignSelf: 'stretch', position: 'relative', height: 2 }}>
                  <Box sx={{ position: 'absolute', top: 0, height: 2, bgcolor: lineColor(b.error), left: n > 0 ? halfGap : 'calc(50% - 1px)', right: n < last ? halfGap : 'calc(50% - 1px)' }} />
                </Box>
              ) : (
                <ArrowHead error={b.error} />
              )}
            </Box>
          ))}
        </Box>
        {bare && (
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <Box sx={{ height: 14, width: 2, bgcolor: lineColor(branches.some((b) => b.error)) }} />
            <ArrowHead error={branches.some((b) => b.error)} />
          </Box>
        )}
        {/* Marked for checks over a whole view: the box its branches go into. */}
        <Box data-fork-join sx={{ display: 'contents' }}>{join}</Box>
      </Box>
    </Box>
  )
}
