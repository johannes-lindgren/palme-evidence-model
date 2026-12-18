import { useContext, type ReactNode, type Ref } from 'react'
import { Box, Collapse, type Theme } from '@mui/material'
import type { Block } from './CalcView'
import { BackdropSide, lineColor, ValueBadge, type SidePad } from './parts'
import { InputsArrow, type InputsToggle } from './InputsButton'
import { InFork, Level } from './nest'

const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** The narrowest a branch of a fork may be, in pixels; below this the fork scrolls sideways. */
export const FORK_MIN_WIDTH = 135

/**
 * The outermost fork on a backdrop scrolls sideways when the tree is wider than the page. It reaches out over the
 * backdrop's padding to the backdrop's edge, and holds the same padding inside, so at rest everything is where it
 * was. Scrolled, the boxes pass under that padding and fade out in it, rather than being cut off at a hard line
 * short of the edge.
 */
const edgeFade = (side: SidePad) => (t: Theme) => {
  const at = (pad: number) => ({ width: `calc(100% + ${t.spacing(2 * pad)})`, mx: -pad, '--edge': t.spacing(pad) })
  const fade = 'linear-gradient(to right, transparent, #000 var(--edge), #000 calc(100% - var(--edge)), transparent)'
  return { ...at(side.xs), [t.breakpoints.up('sm')]: at(side.sm), maskImage: fade, WebkitMaskImage: fade }
}

/**
 * Independent pieces side by side, each with its value on the arrow under it, all joining in one box below (e.g. a Π
 * that multiplies them). Unlike a column, the order of the branches means nothing. Their lines meet in one line, and
 * one arrow goes on from there into the box, on its chip where it has one: one point where everything comes in.
 * `toggle`: the box's inputs fold; the button that hides them is on that one arrow (see InputsArrow).
 * `weights`: how wide each branch is relative to the others (default all 1), e.g. a branch that is itself a fork of three.
 * `rootRef`: the fork's own element, holding its branches and its join.
 * `slide`: the branches slide open and shut (the box's inputs were just shown, or are being hidden): `in` says which
 * way, `appear` slides them open on first drawing, and `onExited` is called once they are shut.
 */
export function Fork({
  branches,
  join,
  weights,
  rootRef,
  toggle,
  slide,
}: {
  branches: Block[]
  join: ReactNode
  weights?: number[]
  rootRef?: Ref<HTMLDivElement>
  toggle?: InputsToggle
  slide?: { in: boolean; appear: boolean; onExited: () => void }
}) {
  const w = (n: number) => weights?.[n] ?? 1
  const last = branches.length - 1
  // The least width (px) before the fork scrolls sideways.
  const least = branches.reduce((a, _, n) => a + w(n), 0) * FORK_MIN_WIDTH
  // Half the gap between branches, so the joining line runs across it.
  const halfGap = { xs: '-3px', sm: '-5px' }
  const error = branches.some((b) => b.error)
  // The outermost fork on a backdrop: it is the one that scrolls, and it fades out at the backdrop's edges.
  const [nested, level, side] = [useContext(InFork), useContext(Level), useContext(BackdropSide)]
  const outermost = !nested && level === 0
  return (
    // Marked for checks over a whole view: a box's inputs (the branches) and the box they go into (the join).
    <Box ref={rootRef} data-fork data-fork-edge={outermost || undefined} sx={[{ width: '100%', overflowX: 'auto' }, outermost && edgeFade(side)]}>
      <InFork.Provider value={true}>
        <Box
          sx={{
            minWidth: least,
            // The outermost fork keeps the backdrop's padding inside, at both ends: it is as wide as what it holds (never
            // narrower than the page), so scrolled all the way to the right its boxes keep that room too.
            ...(outermost && { px: side, width: 'fit-content', minWidth: `max(100%, ${least}px)` }),
          }}
        >
          {/* The branches slide open and shut when the reader shows or hides them; none with reduced motion. They are held
              at the bottom, by the box they go into, so they slide down out of it and back up into it. */}
          <Collapse
            in={slide?.in ?? true}
            appear={slide?.appear ?? false}
            timeout={slide && !reducedMotion() ? 250 : 0}
            onExited={slide?.onExited}
            sx={{ display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}
          >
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
                  {b.out && <ValueBadge label={b.out} between={b.between} error={b.error} editable={b.editable} />}
                  <Box data-fork-line sx={{ height: 22, width: 2, bgcolor: lineColor(b.error) }} />
                  {/* Where the lines meet: one segment each. An outer branch's ends at its own line's outer edge (the centre
                      ± 1px, under the whole 2px line), so the corner is square; an inner side runs on across half the gap to
                      meet the next branch's. */}
                  <Box sx={{ alignSelf: 'stretch', position: 'relative', height: 2 }}>
                    <Box sx={{ position: 'absolute', top: 0, height: 2, bgcolor: lineColor(b.error), left: n > 0 ? halfGap : 'calc(50% - 1px)', right: n < last ? halfGap : 'calc(50% - 1px)' }} />
                  </Box>
                </Box>
              ))}
            </Box>
          </Collapse>
          {/* Marked for checks over a whole view: the one arrow into the box. */}
          <Box data-fork-arrow sx={{ display: 'flex', justifyContent: 'center' }}>
            <InputsArrow toggle={toggle} lead={toggle ? 8 : 14} error={error} />
          </Box>
          {/* Marked for checks over a whole view: the box its branches go into. */}
          <Box data-fork-join sx={{ display: 'contents' }}>
            {join}
          </Box>
        </Box>
      </InFork.Provider>
    </Box>
  )
}
