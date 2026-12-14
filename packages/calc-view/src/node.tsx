import { createContext, useContext, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react'
import { Box, Collapse, IconButton, Paper, Typography } from '@mui/material'
import { cornerSx, useNest } from './nest'
import { DisplayToggle, type ViewMode } from './DisplayToggle'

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
      // Marked for checks over a whole view: the card works its value out (it is not only passing one on).
      data-op-chip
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
function CornerToggle({ open, onToggle, label, inRow }: { open: boolean; onToggle: () => void; label: string; inRow?: boolean }) {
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
      sx={inRow ? undefined : { position: 'absolute', top: 4, right: 4 }}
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

/** Whether a node is only an operation: a chip and nothing of its own, so it is drawn without a card. */
export function isBareOperation(p: { corner?: ReactNode; value?: boolean; title?: ReactNode; description?: ReactNode; links?: ReactNode; body?: ReactNode; inside?: ReactNode; formula?: ReactNode; leading?: ReactNode; onClick?: unknown }): boolean {
  const has = (x: unknown) => x !== undefined && x !== null && x !== false && x !== ''
  return has(p.corner) && !p.value && ![p.title, p.description, p.links, p.body, p.inside, p.formula, p.leading, p.onClick].some(has)
}

/**
 * A node in a tree: a title, a description, its value in the top left corner, and the arrow out of it.
 * A node may have an inside (the boxes it is made of). Then a chevron in the top right corner hides
 * the inside, and the node looks exactly like a leaf; the chevron there shows it again. A leaf is a
 * node whose inside is not drawn (yet), so giving it an inside later changes nothing else.
 */
/** Every box starts open, whatever it says: for drawing a whole view at once (e.g. to check every box in it). */
export const ExpandAllContext = createContext(false)

export function TreeNode(props: Parameters<typeof CardNode>[0]) {
  // An operation with nothing of its own (no title, text, inside or controls) is no card: only its chip, where the arrows meet.
  if (isBareOperation(props))
    return (
      <Box className="bare-operation" data-calc-node="bare" data-node={props.nodeKey} sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%', ...props.sx }}>
        <OperationChip>{props.corner}</OperationChip>
        {/* The line on to the value badge, so the badge never touches the chip. */}
        <Box sx={{ height: 14, width: 2, bgcolor: 'text.secondary' }} />
      </Box>
    )
  return <CardNode {...props} />
}

function CardNode({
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
  formula,
  startFormula,
  asFormula: asFormulaProp,
  onFormula,
  inputsAbove,
  displayLabel = (f) => (f ? 'Show as boxes' : 'Show as a formula'),
  leading,
  onClick,
  label,
  fallback = 'background.paper',
  nodeKey,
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
  /**
   * The inside as one formula. The node then offers both, switched by the boxes/formula button left of the
   * chevron; both stay mounted, so switching back finds the boxes as they were left.
   */
  formula?: ReactNode
  /** Show the formula first. */
  startFormula?: boolean
  /** Boxes or formula, when the caller keeps it (e.g. a fork above the card that goes away for the formula); with onFormula. */
  asFormula?: boolean
  onFormula?: (formula: boolean) => void
  /**
   * The node's inputs are drawn above it (it joins a fork), not inside it. It folds and switches like a node with
   * an inside: the caller takes the inputs away when it is folded or shows the formula, which then opens inside it.
   */
  inputsAbove?: boolean
  /** The labels of the boxes/formula switch: displayLabel(true) shows it as boxes, displayLabel(false) as a formula. */
  displayLabel?: (formula: boolean) => string
  /**
   * The node's own controls (for evidence: the pencil that opens it and its on/off switch), always in its top
   * left corner, where a value node has no badge. Every view gives them here; none places a button itself.
   */
  leading?: ReactNode
  /** Clicking the node (not its inside) opens it elsewhere, e.g. its evidence. */
  onClick?: () => void
  label?: string
  /** The background outside a NestRoot. */
  fallback?: string
  /** Set by the one drawing (NodeView): the node this card is. A view's checks find any card drawn otherwise. */
  nodeKey?: string
  sx?: object
}) {
  const expandAll = useContext(ExpandAllContext)
  const [ownOpen, setOwnOpen] = useState(expandAll || !startCollapsed)
  const open = expandAll || (openProp ?? ownOpen)
  const [ownFormula, setOwnFormula] = useState(!!startFormula)
  const asFormula = asFormulaProp ?? ownFormula
  const setAsFormula = (x: boolean) => (onFormula ? onFormula(x) : setOwnFormula(x))
  const shown = formula && asFormula
  const setOpen = (x: boolean) => (onToggle ? onToggle(x) : setOwnOpen(x))
  // Inputs above the card: open with boxes, they are the fork above; only the formula opens inside the card.
  if (inputsAbove) inside = formula && asFormula ? formula : undefined
  const folds = !!inside || !!inputsAbove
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
    ? { xs: formula ? 10.5 : 8, sm: 11.5 }
    : folds || formula || leading
      ? // Only the toggle (and the switch) on the right to keep clear of; the same on the left keeps the title centred.
        { xs: leading ? 9.5 : formula ? 9 : 3.5, sm: leading ? 10 : formula ? 9.5 : 4 }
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
  const lead = leading && !sideCorner
  // A narrow (stacked) node has its controls in a row of their own above the title, which wraps rather than
  // letting the left and right controls overlap. A wide node keeps them in its corners, beside the title.
  const row = stacked && (lead || folds)
  const leadBox = lead && (
    <Box className="node-actions" onClick={stop} onKeyDown={stop} sx={row ? { display: 'flex' } : { position: 'absolute', top: 4, left: 4, display: 'flex' }}>
      {leading}
    </Box>
  )
  // A box that folds and has a formula: one three-way switch, closed (the card alone), expanded (its boxes) or its
  // expression. A box with no formula on offer keeps the chevron alone.
  const mode: ViewMode = !open ? 'closed' : formula && asFormula ? 'formula' : 'boxes'
  const setMode = (m: ViewMode) => {
    if (m === 'closed') return setOpen(false)
    setAsFormula(m === 'formula')
    if (!open) setOpen(true)
  }
  const formulaBox = formula && folds && (
    <Box className="node-actions node-switches" onClick={stop} onKeyDown={stop} sx={row ? { display: 'flex', ml: 'auto' } : { position: 'absolute', top: 4, right: 6, display: 'flex' }}>
      <DisplayToggle mode={mode} onChange={setMode} labels={{ closed: toggleLabel(true), boxes: displayLabel(true), formula: displayLabel(false) }} />
    </Box>
  )
  const chevron = folds && !formulaBox && <CornerToggle open={open} onToggle={() => setOpen(!open)} label={toggleLabel(open)} inRow={!!row} />
  return (
    <Paper
      variant="outlined"
      {...clickable}
      // What the box is, for checks over a whole view: what it holds, and whether it folds and switches to a formula.
      data-calc-node={value ? 'value' : 'operation'}
      data-node={nodeKey}
      data-inputs={inputsAbove ? 'above' : inside ? 'inside' : 'none'}
      data-fold={chevron || formulaBox ? '1' : '0'}
      data-switch={formulaBox ? '1' : '0'}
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
        pb: showInside && exit && !shown && !body ? 0 : 2,
        ...(onClick && {
          cursor: 'pointer',
          '&:hover': { borderColor: 'primary.main' },
          '&:focus-visible': { outline: 2, outlineColor: 'primary.main' },
        }),
        // The closed/expanded/expression switch always shows: it is how the card folds, as the chevron was.
        ...sx,
      }}
    >
      {row && (
        <Box className="node-actions node-row" onClick={stop} onKeyDown={stop} sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 0.5, mt: -0.75, mx: { xs: -0.75, sm: -1.25 }, minHeight: 28 }}>
          {leadBox || <span />}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, ml: 'auto' }}>
            {formulaBox}
            {chevron}
          </Box>
        </Box>
      )}
      {/* Only the title keeps clear of the corner value and the toggle; what follows uses the full width. */}
      <Box>
        {title && (
          <Typography ref={titleRef} sx={{ fontWeight: 700, fontSize: '1.05rem', px: stacked ? 0 : side, ...((below || (stacked && !row)) && { pt: '1.7em' }) }}>
            {title}
          </Typography>
        )}
        {description && (
          <Typography variant="body2" color="text.secondary" component="div" data-description sx={{ mb: 0.5 }}>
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
            {nest.inside(
              formula && !inputsAbove ? (
                <>
                  <Box sx={{ display: asFormula ? 'none' : 'block' }}>{inside}</Box>
                  <Box sx={{ display: asFormula ? 'block' : 'none' }}>{formula}</Box>
                </>
              ) : (
                inside
              ),
            )}
          </Box>
        </Collapse>
      )}
      {showInside && exit && !shown && !body && <Box sx={{ flex: 1, minHeight: 16, width: 2, alignSelf: 'center', bgcolor: 'text.secondary' }} />}
      {body && <Box sx={{ mt: showInside ? 1 : 0 }}>{body}</Box>}
      {sideCorner && (
        // Marked for checks over a whole view: a value belongs on the arrow below its card, not in its corner.
        <Box component="span" ref={cornerRef} data-side-corner sx={{ ...cornerSx, top: 8, left: 8, px: 0.75, lineHeight: 1.4, border: 1, borderColor: 'text.secondary', borderRadius: 1 }}>
          {corner}
        </Box>
      )}
      {onEdge && (
        <OperationChip sx={{ position: 'absolute', top: 0, left: '50%', transform: 'translate(-50%, -50%)', zIndex: 1 }}>
          {corner}
        </OperationChip>
      )}
      {!row && (
        <>
          {chevron}
          {leadBox}
          {formulaBox}
        </>
      )}
    </Paper>
  )
}
