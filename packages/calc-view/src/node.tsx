import { useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react'
import { Box, Collapse, IconButton, Paper, Typography } from '@mui/material'
import { cornerSx, useNest } from './nest'

/** The operation chip's height, in pixels; half of it sticks out above the card. */
const EDGE_CHIP_HEIGHT = 28

/**
 * An operation (× 33, 1 ÷, Π) as a small chip with a dashed dark outline on white, the same at every
 * depth (card backgrounds alternate, chips do not): a value has a solid outline, an operation a dashed
 * one. On a card it sits half over the top edge, where the arrow comes in.
 */
export function OperationChip({ children, sx }: { children: ReactNode; sx?: object }) {
  return (
    <Box
      component="span"
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        height: EDGE_CHIP_HEIGHT,
        boxSizing: 'border-box',
        px: 1,
        fontWeight: 700,
        // The maths font, as in the formulas.
        fontFamily: 'KaTeX_Main, Times New Roman, serif',
        fontSize: '1.05rem',
        lineHeight: 1,
        whiteSpace: 'nowrap',
        // Solid white, so the card's border does not show through.
        bgcolor: 'background.paper',
        border: 1,
        borderStyle: 'dashed',
        borderColor: 'text.secondary',
        borderRadius: 1,
        ...sx,
      }}
    >
      {children}
    </Box>
  )
}

/**
 * A small round button in a node's top right corner: a chevron, down to expand, up to collapse.
 * It turns by flipping over its horizontal axis.
 */
function CornerToggle({ open, onToggle, label }: { open: boolean; onToggle: () => void; label: string }) {
  const toggle = (e: MouseEvent) => {
    e.stopPropagation()
    onToggle()
  }
  return (
    <IconButton
      size="small"
      onClick={toggle}
      onKeyDown={(e: KeyboardEvent) => e.stopPropagation()}
      aria-expanded={open}
      aria-label={label}
      title={label}
      sx={{ position: 'absolute', top: 4, right: 4 }}
    >
      <Box
        component="svg"
        viewBox="0 0 16 16"
        sx={{
          width: 16,
          height: 16,
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 2,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          transform: open ? 'rotateX(180deg)' : 'none',
          transition: 'transform 250ms ease',
          '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
        }}
      >
        <path d="M3,6 L8,11 L13,6" />
      </Box>
    </IconButton>
  )
}

/**
 * A node in a tree: a title, a description, its value in the top left corner, and the arrow out of it.
 * A node may have an inside (the boxes it is made of). Then a chevron in the top right corner hides
 * the inside, and the node looks exactly like a leaf; the chevron there shows it again. A leaf is a
 * node whose inside is not drawn (yet), so giving it an inside later changes nothing else.
 */
export function TreeNode({
  title,
  description,
  links,
  corner,
  inside,
  body,
  exit,
  startCollapsed,
  open: openProp,
  onToggle,
  stacked,
  value,
  arrowsBeside,
  toggleLabel = (open) => (open ? 'Collapse' : 'Expand'),
  actions,
  leading,
  onClick,
  label,
  fallback = 'background.paper',
  sx,
}: {
  title?: ReactNode
  description?: ReactNode
  /** Links under the description, e.g. to a write-up. */
  links?: ReactNode
  /**
   * What the node does to the value coming in (× 483, ÷ 36), on its top edge where the arrow lands.
   * On a value node: its value, as a badge in the top left (only where no arrow below shows it).
   */
  corner?: ReactNode
  /** The node is a value, not an operation: its value is a badge on its bottom edge, not a chip on its top. */
  value?: boolean
  /** The arrows come in beside the operation chip, not onto it (e.g. a fork's branches into Π): no room kept above it. */
  arrowsBeside?: boolean
  /** The boxes the node is made of. Without it, the node is a leaf. */
  inside?: ReactNode
  /** Shown under the description, and under the inside when it is open: the inputs, notes. */
  body?: ReactNode
  /** The inside's last arrow leaves the node: a line runs from the last box out through the bottom edge. */
  exit?: boolean
  startCollapsed?: boolean
  /** Open or folded, when the caller keeps it (e.g. so a fork can widen the branch that opens); with onToggle. */
  open?: boolean
  onToggle?: (open: boolean) => void
  /** The title under the corner row rather than beside it: for narrow nodes, e.g. the branches of a fork. */
  stacked?: boolean
  toggleLabel?: (open: boolean) => string
  /** More buttons in the top right corner, left of the chevron (e.g. boxes or formula). */
  actions?: ReactNode
  /** A button in the top left corner (e.g. an on/off switch), where a value node has no badge. */
  leading?: ReactNode
  /** Clicking the node (not its inside) opens it elsewhere, e.g. its evidence. */
  onClick?: () => void
  label?: string
  /** The background outside a NestRoot. */
  fallback?: string
  sx?: object
}) {
  const [ownOpen, setOwnOpen] = useState(!startCollapsed)
  const open = openProp ?? ownOpen
  const setOpen = (x: boolean) => (onToggle ? onToggle(x) : setOwnOpen(x))
  const nest = useNest(fallback)
  const hasCorner = corner !== undefined && corner !== null && corner !== false
  // An operation sits on the top edge, where the arrow comes in; only a value's badge needs room beside the title.
  const onEdge = hasCorner && !value
  const sideCorner = hasCorner && !onEdge
  const showInside = !!inside && open
  const reducedMotion = typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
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
  // Room for the corner value and the toggle, on both sides of the title so it stays centred.
  // With the boxes/formula switch beside the toggle, a little more on narrow screens.
  const side = sideCorner
    ? { xs: actions ? 10.5 : 8, sm: 11.5 }
    : inside || actions || leading
      ? // Only the toggle (and the switch) on the right to keep clear of; the same on the left keeps the title centred.
        { xs: leading ? 9.5 : actions ? 7 : 3.5, sm: leading ? 10 : actions ? 7.5 : 4 }
      : { xs: 0, sm: 0.5 }
  // A corner value wider than that room (÷ 14,000 handguns) would lie on the title: then the title goes below it.
  const cornerRef = useRef<HTMLElement>(null)
  const titleRef = useRef<HTMLElement>(null)
  const [below, setBelow] = useState(false)
  useLayoutEffect(() => {
    const c = cornerRef.current
    const t = titleRef.current
    if (!c || !t) return
    const check = () => setBelow(c.offsetWidth + 4 > parseFloat(getComputedStyle(t).paddingLeft))
    check()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(check)
    ro.observe(c)
    ro.observe(t)
    return () => ro.disconnect()
  }, [sideCorner, !!title])
  const stop = (e: MouseEvent | KeyboardEvent) => e.stopPropagation()
  return (
    <Paper
      variant="outlined"
      {...clickable}
      sx={{
        position: 'relative',
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        textAlign: 'center',
        // Every card has the same light border and alternating depth colour: what a card is shows on its
        // chip (dashed: an operation) or badge (solid: a value), as in the legend, not on the card's own edge.
        bgcolor: nest.bg,
        px: { xs: 1, sm: 1.5 },
        pt: onEdge ? 2 : 1.25,
        // The operation chip sticks out above the card: keep the arrow coming in clear of it, so it ends on the chip.
        ...(onEdge && !arrowsBeside && { mt: `${EDGE_CHIP_HEIGHT / 2}px` }),
        // Room at the bottom for the value badge that may sit half over the edge.
        pb: showInside && exit && !body ? 0 : 2,
        ...(onClick && {
          cursor: 'pointer',
          '&:hover': { borderColor: 'primary.main' },
          '&:focus-visible': { outline: 2, outlineColor: 'primary.main' },
        }),
        // The switches on the right (on/off, boxes/formula) show while the card is hovered (not one inside it) or
        // has focus, and always on touch screens, which cannot hover; one marked "stays" (a switched-off piece of
        // evidence) always shows. Hidden by opacity, so nothing moves and they stay tabbable. The top left button
        // (edit) and the fold chevron always show.
        '& > .node-switches > *': { opacity: 0, transition: 'opacity 120ms' },
        '&:hover:not(:has(.MuiPaper-root:hover)) > .node-switches > *, &:focus-within > .node-switches > *, & > .node-switches > .stays': { opacity: 1 },
        '@media (hover: none)': { '& > .node-switches > *': { opacity: 1 } },
        ...sx,
      }}
    >
      {/* Only the title keeps clear of the corner value and the toggle; what follows uses the full width. */}
      <Box>
        {title && (
          <Typography ref={titleRef} sx={{ fontWeight: 700, fontSize: '1.05rem', px: stacked ? 0 : side, ...((below || stacked) && { pt: '1.7em' }) }}>
            {title}
          </Typography>
        )}
        {description && (
          <Typography variant="body2" color="text.secondary" component="div" sx={{ mb: 0.5 }}>
            {description}
          </Typography>
        )}
        {/* The links wrap inside the node, however narrow it is. */}
        {links && <Box sx={{ display: 'flex', justifyContent: 'center', my: 0.5, '& > *': { minWidth: 0, maxWidth: '100%' } }}>{links}</Box>}
      </Box>
      {/* The inside slides open and shut (none with reduced motion); it is only drawn while open or closing. */}
      {!!inside && (
        <Collapse in={open} mountOnEnter unmountOnExit timeout={reducedMotion ? 0 : 250} sx={{ width: '100%' }}>
          <Box onClick={stop} onKeyDown={stop} sx={{ width: '100%', mt: 0.75, textAlign: 'left', cursor: 'auto' }}>
            {nest.inside(inside)}
          </Box>
        </Collapse>
      )}
      {showInside && exit && !body && <Box sx={{ flex: 1, minHeight: 16, width: 2, alignSelf: 'center', bgcolor: 'text.secondary' }} />}
      {body && <Box sx={{ mt: showInside ? 1 : 0 }}>{body}</Box>}
      {sideCorner && (
        <Box component="span" ref={cornerRef} sx={{ ...cornerSx, top: 8, left: 8, px: 0.75, lineHeight: 1.4, border: 1, borderColor: 'text.secondary', borderRadius: 1 }}>
          {corner}
        </Box>
      )}
      {onEdge && (
        <OperationChip sx={{ position: 'absolute', top: 0, left: '50%', transform: 'translate(-50%, -50%)', zIndex: 1 }}>
          {corner}
        </OperationChip>
      )}
      {inside && <CornerToggle open={open} onToggle={() => setOpen(!open)} label={toggleLabel(open)} />}
      {leading && !sideCorner && (
        <Box className="node-actions" onClick={stop} onKeyDown={stop} sx={{ position: 'absolute', top: 4, left: 4, display: 'flex' }}>
          {leading}
        </Box>
      )}
      {actions && (
        <Box className="node-actions node-switches" onClick={stop} onKeyDown={stop} sx={{ position: 'absolute', top: 4, right: inside ? 34 : 4, display: 'flex', gap: 0.5 }}>
          {actions}
        </Box>
      )}
    </Paper>
  )
}
