import { createContext, isValidElement, useContext, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type Ref } from 'react'
import { Box, type Theme } from '@mui/material'
import type { Block } from './CalcView'
import { ArrowHead, BACKDROP_PAD, lineColor, ValueBadge } from './parts'
import { Level } from './nest'
import { CHIP_GROW_LEFT, CHIP_GROW_RIGHT, CHIP_REACH, CHIP_SHIFT, hasEdgeChip, isBareOperation } from './node'

/** The narrowest a branch of a fork may be, in pixels; below this the fork scrolls sideways. */
export const FORK_MIN_WIDTH = 135

/** Half an arrowhead's width, and the least room between an arrowhead and the side of a chip it passes, in pixels. */
const HALF_HEAD = 7
const CLEAR = 2
/** The furthest the chip is moved aside (px): enough to free an arrowhead its side would cut, wherever the arrow is. */
const MAX_SHIFT = HALF_HEAD + CLEAR

/**
 * Where each arrow of a fork ends: on the chip of the box below (true) or on the box's top edge; how far the chip is
 * moved aside, and how far it grows out at its left and right sides (px).
 */
export interface Landings {
  lands: boolean[]
  shift: number
  grow: [number, number]
}

/**
 * Where each arrow of a fork ends, from where the arrows and the chip of the box below are (pixels along x). The chip
 * sits on the box's top edge, half above it. An arrow over the chip lands on the chip; any other goes on, beside the
 * chip, to the box's top edge. So no arrow stops in the air beside the chip, and none runs in behind it. No arrowhead
 * is cut by the chip's side: where one would be, the chip moves aside by the few pixels that takes (`shift`). Where no
 * move frees every arrow (arrows near both its sides), the chip grows out under each head its side would cut (`grow`),
 * so those arrows land on it whole.
 */
export function landings(arrows: number[], chip: { left: number; right: number } | undefined): Landings {
  if (!chip) return { lands: arrows.map(() => false), shift: 0, grow: [0, 0] }
  // How far inside the chip an arrow's tip is (negative: outside it), with the chip moved by s.
  const inside = (x: number, s: number) => Math.min(x - (chip.left + s), chip.right + s - x)
  // Cut by the chip's side: the head is partly on the chip, or so close beside it that its side runs in under the head.
  const cut = (x: number, s: number) => inside(x, s) > -(HALF_HEAD + CLEAR) && inside(x, s) < HALF_HEAD
  const shifts = [0, ...Array.from({ length: MAX_SHIFT }, (_, n) => [n + 1, -(n + 1)]).flat()]
  const shift = shifts.find((s) => !arrows.some((x) => cut(x, s)))
  if (shift !== undefined) return { lands: arrows.map((x) => inside(x, shift) >= 0), shift, grow: [0, 0] }
  // Each side grows out past the heads it would cut, by the room a head needs on the chip.
  const cutAt = arrows.filter((x) => cut(x, 0))
  const mid = (chip.left + chip.right) / 2
  // Whole pixels: the chip's width as drawn is rounded, and a measure taken off it would otherwise never settle.
  const out = (xs: number[], from: (x: number) => number) => Math.ceil(Math.max(0, ...xs.map((x) => HALF_HEAD + CLEAR - from(x))))
  const grow: [number, number] = [out(cutAt.filter((x) => x < mid), (x) => x - chip.left), out(cutAt.filter((x) => x >= mid), (x) => chip.right - x)]
  return { lands: arrows.map((x) => x >= chip.left - grow[0] && x <= chip.right + grow[1]), shift: (grow[1] - grow[0]) / 2, grow }
}

const centre = (e: Element) => {
  const r = e.getBoundingClientRect()
  return r.left + r.width / 2
}
const child = (e: Element | null | undefined, attr: string) => [...(e?.children ?? [])].find((c) => c.hasAttribute(attr))

/** A fork's arrows and the chip of the box they go into, measured as drawn; undefined when there is no chip or nothing is laid out. */
function measured(fork: Element): Landings | undefined {
  const [row, join] = [fork.children[0], child(fork, 'data-fork-join')]
  const card = join?.children[0]
  const chip = child(card, 'data-op-chip')
  if (!card || !chip) return undefined
  // The chip as it is without growing: what it has grown by is taken off.
  const style = getComputedStyle(chip)
  const grown = [CHIP_GROW_LEFT, CHIP_GROW_RIGHT].reduce((a, v) => a + (parseFloat(style.getPropertyValue(v)) || 0), 0)
  const width = chip.getBoundingClientRect().width - grown
  if (!(width > 0)) return undefined
  // Where the chip is before it is moved aside: centred on its card.
  const mid = centre(card)
  const arrows = [...row.children].map((c) => child(c, 'data-fork-line')).filter((l) => !!l).map(centre)
  return landings(arrows, { left: mid - width / 2, right: mid + width / 2 })
}

/** Where the chip of the box a fork joins in is moved, and how far it grows, as the chip reads it (see OperationChip on a card's edge). */
const chipPlace = (p: Landings) => ({ [CHIP_SHIFT]: `${p.shift}px`, [CHIP_GROW_LEFT]: `${p.grow[0]}px`, [CHIP_GROW_RIGHT]: `${p.grow[1]}px` }) as CSSProperties

/** Inside a fork: a fork in one of its branches does not scroll on its own, the outermost one does. */
const InFork = createContext(false)

/**
 * The outermost fork on a backdrop scrolls sideways when the tree is wider than the page. It reaches out over the
 * backdrop's padding to the backdrop's edge, and holds the same padding inside, so at rest everything is where it
 * was. Scrolled, the boxes pass under that padding and fade out in it, rather than being cut off at a hard line
 * short of the edge.
 */
const edgeFade = (t: Theme) => {
  const at = (pad: number) => ({ width: `calc(100% + ${t.spacing(2 * pad)})`, mx: -pad, '--edge': t.spacing(pad) })
  const fade = 'linear-gradient(to right, transparent, #000 var(--edge), #000 calc(100% - var(--edge)), transparent)'
  return { ...at(BACKDROP_PAD.xs), [t.breakpoints.up('sm')]: at(BACKDROP_PAD.sm), maskImage: fade, WebkitMaskImage: fade }
}

/**
 * The same landings, give or take a pixel: what is drawn moves the chip by whole pixels, and is measured again, so a
 * measure that differs by a fraction of a pixel from the last is no reason to draw again (it would never settle).
 */
const same = (a: Landings | undefined, b: Landings | undefined) =>
  a === b ||
  (!!a &&
    !!b &&
    Math.abs(a.shift - b.shift) <= 1 &&
    a.grow.every((x, n) => Math.abs(x - b.grow[n]) <= 1) &&
    a.lands.length === b.lands.length &&
    a.lands.every((x, n) => x === b.lands[n]))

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
  const props = isValidElement(join) ? (join.props as Parameters<typeof isBareOperation>[0]) : undefined
  // A join that is only an operation's chip: the branches' lines meet in one arrow down to it, not one arrow each onto a card.
  const bare = !!props && isBareOperation(props)
  // A join with an operation's chip on its top edge: each arrow ends on the chip or, beside it, on the card's edge.
  const edge = !!props && hasEdgeChip(props)
  const last = branches.length - 1
  // Half the gap between branches, so the joining line runs across it.
  const halfGap = { xs: '-3px', sm: '-5px' }
  // Which arrows land on the chip: measured once drawn, and again whenever the fork or the chip changes size. Until
  // then (and where nothing is laid out) one arrow alone is over the chip, which is centred, and several are not.
  const inner = useRef<HTMLDivElement>(null)
  const [place, setPlace] = useState<Landings>()
  const measure = () => {
    const next = edge && inner.current ? measured(inner.current) : undefined
    setPlace((was) => (same(was, next) ? was : next))
  }
  useLayoutEffect(measure)
  useLayoutEffect(() => {
    const el = inner.current
    if (!el || !edge || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    const chip = child(child(el, 'data-fork-join')?.children[0], 'data-op-chip')
    if (chip) ro.observe(chip)
    return () => ro.disconnect()
  }, [edge])
  // The outermost fork on a backdrop: it is the one that scrolls, and it fades out at the backdrop's edges.
  const [nested, level] = [useContext(InFork), useContext(Level)]
  const outermost = !nested && level === 0
  const lands = (n: number) => (edge && place ? !!place.lands[n] : branches.length === 1)
  // Beside the chip an arrow goes on through the room the chip takes above its card, to the card's top edge.
  const on = (n: number) => edge && !lands(n)
  return (
    // Marked for checks over a whole view: a box's inputs (the branches) and the box they go into (the join).
    <Box ref={rootRef} data-fork data-fork-edge={outermost || undefined} sx={[{ width: '100%', overflowX: 'auto' }, outermost && edgeFade]}>
      <InFork.Provider value={true}>
        <Box ref={inner} sx={{ minWidth: branches.reduce((a, _, n) => a + w(n), 0) * FORK_MIN_WIDTH, ...(outermost && { px: BACKDROP_PAD }) }}>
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
                <Box data-fork-line sx={{ height: 22 + (on(n) ? CHIP_REACH : 0), width: 2, bgcolor: lineColor(b.error) }} />
                {bare ? (
                  // One segment: an outer branch's ends at its own line's outer edge (the centre ± 1px, under the whole 2px
                  // line), so the corner is square; an inner side runs on across half the gap to meet the next branch's.
                  <Box sx={{ alignSelf: 'stretch', position: 'relative', height: 2 }}>
                    <Box sx={{ position: 'absolute', top: 0, height: 2, bgcolor: lineColor(b.error), left: n > 0 ? halfGap : 'calc(50% - 1px)', right: n < last ? halfGap : 'calc(50% - 1px)' }} />
                  </Box>
                ) : (
                  // Marked for checks over a whole view: what the arrow ends on. The part of an arrow that goes on beside
                  // the chip takes no room of its own: it lies in the room the chip takes above its card.
                  <Box data-fork-arrow={edge && lands(n) ? 'chip' : 'box'} sx={{ mb: on(n) ? `-${CHIP_REACH}px` : 0 }}>
                    <ArrowHead error={b.error} />
                  </Box>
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
          <Box data-fork-join style={edge && place && (place.shift || place.grow.some((x) => x)) ? chipPlace(place) : undefined} sx={{ display: 'contents' }}>
            {join}
          </Box>
        </Box>
      </InFork.Provider>
    </Box>
  )
}
