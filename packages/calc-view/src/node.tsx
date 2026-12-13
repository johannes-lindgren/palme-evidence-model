import { useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react'
import { Box, IconButton, Paper, Typography } from '@mui/material'
import { cornerSx, useNest } from './nest'
import { OP_ROOM, OpChip, VALUE_ROOM, ValueBadge } from './parts'

/** A small round button in a node's top right corner: minus to collapse, plus to expand. */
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
      <Box component="svg" viewBox="0 0 16 16" sx={{ width: 16, height: 16, stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' }}>
        <path d={open ? 'M3,8 H13' : 'M3,8 H13 M8,3 V13'} />
      </Box>
    </IconButton>
  )
}

/**
 * A node in a tree: a title, a description, its value in the top left corner, and the arrow out of it.
 * A node may have an inside (the boxes it is made of). Then a minus in the top right corner hides
 * the inside, and the node looks exactly like a leaf; the plus there shows it again. A leaf is a
 * node whose inside is not drawn (yet), so giving it an inside later changes nothing else.
 */
export function TreeNode({
  title,
  description,
  links,
  corner,
  op,
  result,
  inside,
  body,
  exit,
  startCollapsed,
  toggleLabel = (open) => (open ? 'Collapse' : 'Expand'),
  actions,
  onClick,
  label,
  fallback = 'background.paper',
  sx,
}: {
  title?: ReactNode
  description?: ReactNode
  /** Links under the description, e.g. to a write-up. */
  links?: ReactNode
  /** The node's value, in its top left corner (× 483, ÷36, 1 in 14,000). */
  corner?: ReactNode
  /** What the node does to the value coming in (× 483, ÷ 36): a chip half over its top edge, where the arrow comes in. */
  op?: ReactNode
  /** The value that comes out of the node, when no arrow below carries it: a badge half over its bottom edge. */
  result?: ReactNode
  /** The boxes the node is made of. Without it, the node is a leaf. */
  inside?: ReactNode
  /** Shown under the description, and under the inside when it is open: the inputs, notes. */
  body?: ReactNode
  /** The inside's last arrow leaves the node: a line runs from the last box out through the bottom edge. */
  exit?: boolean
  startCollapsed?: boolean
  toggleLabel?: (open: boolean) => string
  /** More buttons in the top right corner, left of the minus/plus (e.g. boxes or formula). */
  actions?: ReactNode
  /** Clicking the node (not its inside) opens it elsewhere, e.g. its evidence. */
  onClick?: () => void
  label?: string
  /** The background outside a NestRoot. */
  fallback?: string
  sx?: object
}) {
  const [open, setOpen] = useState(!startCollapsed)
  const nest = useNest(fallback)
  const hasCorner = corner !== undefined && corner !== null && corner !== false
  const showInside = !!inside && open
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
  const side = hasCorner || inside ? { xs: actions ? 10.5 : 8, sm: 11.5 } : { xs: 0, sm: 0.5 }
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
  }, [hasCorner, !!title])
  const stop = (e: MouseEvent | KeyboardEvent) => e.stopPropagation()
  const paper = (
    <Paper
      variant="outlined"
      {...clickable}
      sx={{
        position: 'relative',
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        textAlign: 'center',
        bgcolor: nest.bg,
        px: { xs: 1, sm: 1.5 },
        pt: op ? `${10 + OP_ROOM}px` : 1.25,
        // Room at the bottom for the upper half of the value badge that sits on the bottom edge.
        pb: showInside && exit && !body ? 0 : `${10 + VALUE_ROOM}px`,
        ...(onClick && {
          cursor: 'pointer',
          '&:hover': { borderColor: 'primary.main' },
          '&:focus-visible': { outline: 2, outlineColor: 'primary.main' },
        }),
        ...sx,
      }}
    >
      {/* Only the title keeps clear of the corner value and the toggle; what follows uses the full width. */}
      <Box>
        {title && (
          <Typography ref={titleRef} sx={{ fontWeight: 700, fontSize: '1.05rem', px: side, ...(below && { pt: '1.7em' }) }}>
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
      {showInside && (
        <Box onClick={stop} onKeyDown={stop} sx={{ width: '100%', mt: 0.75, textAlign: 'left', cursor: 'auto' }}>
          {nest.inside(inside)}
        </Box>
      )}
      {showInside && exit && !body && <Box sx={{ flex: 1, minHeight: 10 + VALUE_ROOM * 2, width: 2, alignSelf: 'center', bgcolor: 'text.secondary' }} />}
      {body && <Box sx={{ mt: showInside ? 1 : 0 }}>{body}</Box>}
      {hasCorner && (
        <Box component="span" ref={cornerRef} sx={cornerSx}>
          {corner}
        </Box>
      )}
      {inside && <CornerToggle open={open} onToggle={() => setOpen(!open)} label={toggleLabel(open)} />}
      {actions && (
        <Box onClick={stop} onKeyDown={stop} sx={{ position: 'absolute', top: 4, right: inside ? 34 : 4, display: 'flex' }}>
          {actions}
        </Box>
      )}
    </Paper>
  )
  if (!op && !result) return paper
  return (
    <Box sx={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      {op && <OpChip>{op}</OpChip>}
      {paper}
      {result && <ValueBadge>{result}</ValueBadge>}
    </Box>
  )
}
