import { createContext, useContext, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react'
import { Box, Collapse, Paper, Typography } from '@mui/material'
import { cornerSx, useNest } from './nest'
import { DisplayToggle } from './DisplayToggle'

/** The operation chip's height, in pixels; half of it sticks out above the card. */
const EDGE_CHIP_HEIGHT = 28
/** How far an operation's chip sticks out above its card, in pixels: an arrow that lands on the chip ends this far above the card. */
export const CHIP_REACH = EDGE_CHIP_HEIGHT / 2
/**
 * The chip of the box a fork joins in may be moved this far sideways, and grow out at its sides by these (CSS
 * variables, in px), so that no arrowhead is cut by its side: see Fork. Its sign stays where it was.
 */
export const CHIP_SHIFT = '--chip-shift'
export const CHIP_GROW_LEFT = '--chip-grow-left'
export const CHIP_GROW_RIGHT = '--chip-grow-right'
/** None of that reaches a chip drawn inside a card. */
const CHIP_AT_REST = { [CHIP_SHIFT]: '0px', [CHIP_GROW_LEFT]: '0px', [CHIP_GROW_RIGHT]: '0px' }

/** A card's buttons sit this far (px) from its edges, the same from the top as from the side. Its padding is 10px on top (16px with a chip on the edge) and 8px (12px from sm) at the sides, so a row of buttons moves out by the difference; below a chip on the edge, the row keeps clear of it. */
const INSET = 6
/** A card's padding: on the sides, and on top (more with an operation's chip, which reaches into the card). */
const PX = { xs: 8, sm: 12 }
const EDGE_TOP = 16
const PLAIN_TOP = 10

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

const has = (x: unknown) => x !== undefined && x !== null && x !== false && x !== ''

/** Whether a node is only an operation: a chip and nothing of its own, so it is drawn without a card. */
export function isBareOperation(p: { corner?: ReactNode; value?: boolean; title?: ReactNode; description?: ReactNode; links?: ReactNode; body?: ReactNode; inside?: ReactNode; formula?: ReactNode; leading?: ReactNode; onClick?: unknown }): boolean {
  return has(p.corner) && !p.value && ![p.title, p.description, p.links, p.body, p.inside, p.formula, p.leading, p.onClick].some(has)
}

/** Whether a node's card has an operation's chip on its top edge, sticking out above it (see CHIP_REACH). */
export function hasEdgeChip(p: Parameters<typeof isBareOperation>[0]): boolean {
  return has(p.corner) && !p.value && !isBareOperation(p)
}

/**
 * A node in a tree: a title, a description, its value in the top left corner, and the arrow out of it.
 * A node may have an inside (the boxes it is made of). Then a chevron in the top right corner hides
 * the inside, and the node looks exactly like a leaf; the chevron there shows it again. A leaf is a
 * node whose inside is not drawn (yet), so giving it an inside later changes nothing else.
 */
/** Every box starts open, whatever it says: for drawing a whole view at once (e.g. to check every box in it). */
export const ExpandAllContext = createContext(false)
/** Every box that has a formula shows it, whatever it says: for drawing a whole view at once (e.g. to check every formula in it). */
export const ShowFormulasContext = createContext(false)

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
  toggleLabel = (open) => (open ? 'Hide the inputs' : 'Show the inputs'),
  formula,
  asFormula: asFormulaProp,
  onFormula,
  inputsAbove,
  displayLabel = (f) => (f ? 'Hide the formula' : 'Show the formula'),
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
  const [ownFormula, setOwnFormula] = useState(false)
  const asFormula = useContext(ShowFormulasContext) || (asFormulaProp ?? ownFormula)
  const setAsFormula = (x: boolean) => (onFormula ? onFormula(x) : setOwnFormula(x))
  const shown = formula && asFormula
  const setOpen = (x: boolean) => (onToggle ? onToggle(x) : setOwnOpen(x))
  // Inputs above the card: they are the fork above, shown or hidden by the caller; nothing opens inside the card.
  if (inputsAbove) inside = undefined
  const folds = !!inside || !!inputsAbove
  const nest = useNest(fallback)
  const hasCorner = corner !== undefined && corner !== null && corner !== false
  // An operation sits on the top edge, where the arrow comes in; only a value's badge needs room beside the title.
  const onEdge = hasCorner && !value
  const sideCorner = hasCorner && !onEdge
  const showInside = (!!inside && open) || !!shown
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
  // A key pressed on a control is not a key pressed on the card (Enter there opens it). Escape is neither's: it goes on
  // to what the card is drawn in, so a dialog holding the card still closes with the focus on one of its controls.
  const stopKey = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') e.stopPropagation()
  }
  const lead = leading && !sideCorner
  // A narrow (stacked) node has its controls in a row of their own above the title, one line, so each group keeps
  // the same inset from the top as from its side. A wide node keeps them in its corners, beside the title.
  const row = stacked && (lead || folds)
  // The row starts at the card's top padding (below an operation's chip, which reaches into the card): its buttons sit
  // as far from the side as from the top, so the row is moved in (or out) by the difference.
  const top = onEdge ? EDGE_TOP : PLAIN_TOP
  const rowSide = { xs: `${top - PX.xs}px`, sm: `${top - PX.sm}px` }
  const leadBox = lead && (
    <Box className="node-actions" onClick={stop} onKeyDown={stopKey} sx={row ? { display: 'flex' } : { position: 'absolute', top: INSET, left: INSET, display: 'flex' }}>
      {leading}
    </Box>
  )
  // Two on/off buttons, each on its own: the inputs coming in (or the inside), and the formula.
  const formulaBox = (folds || formula) && (
    <Box className="node-actions node-switches" onClick={stop} onKeyDown={stopKey} sx={row ? { display: 'flex', ml: 'auto' } : { position: 'absolute', top: INSET, right: INSET, display: 'flex' }}>
      <DisplayToggle
        inputs={folds ? { on: open, set: setOpen, label: toggleLabel(open) } : undefined}
        formula={formula ? { on: !!asFormula, set: setAsFormula, label: displayLabel(!!asFormula) } : undefined}
      />
    </Box>
  )
  return (
    <Paper
      variant="outlined"
      {...clickable}
      // What the box is, for checks over a whole view: what it holds, and whether it folds and switches to a formula.
      data-calc-node={value ? 'value' : 'operation'}
      data-node={nodeKey}
      data-inputs={inputsAbove ? 'above' : inside ? 'inside' : 'none'}
      data-fold={folds ? '1' : '0'}
      data-switch={formula ? '1' : '0'}
      sx={{
        position: 'relative',
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        textAlign: 'center',
        // Every card has the same light border and alternating depth colour: what a card is shows on its
        // chip (dashed: an operation) or badge (solid: a value), as in the legend, not on the card's own edge.
        bgcolor: nest.bg,
        px: { xs: `${PX.xs}px`, sm: `${PX.sm}px` },
        pt: `${onEdge ? EDGE_TOP : PLAIN_TOP}px`,
        // The operation chip sticks out above the card: room for it, so an arrow coming in over it ends on the chip.
        // An arrow beside the chip goes on through this room to the card's top edge (see Fork).
        ...(onEdge && { mt: `${CHIP_REACH}px` }),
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
        <Box className="node-actions node-row" onClick={stop} onKeyDown={stopKey} sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 0.5, mx: rowSide }}>
          {leadBox || <span />}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, ml: 'auto' }}>
            {formulaBox}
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
          {/* What is drawn inside has chips of its own: where this card's chip was moved aside does not reach them. */}
          <Box onClick={stop} onKeyDown={stopKey} sx={{ width: '100%', mt: 0.75, textAlign: 'left', cursor: 'auto', ...CHIP_AT_REST }}>
            {nest.inside(inside)}
          </Box>
        </Collapse>
      )}
      {/* The formula, on its own switch: shown with or without the inputs. */}
      {!!formula && (
        <Collapse in={!!asFormula} mountOnEnter unmountOnExit timeout={reducedMotion ? 0 : 250} sx={{ width: '100%' }}>
          <Box onClick={stop} onKeyDown={stopKey} sx={{ width: '100%', mt: 0.75, textAlign: 'left', cursor: 'auto' }}>
            {nest.inside(formula)}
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
        <OperationChip
          sx={{
            position: 'absolute',
            top: 0,
            left: '50%',
            transform: `translate(calc(-50% + var(${CHIP_SHIFT}, 0px)), -50%)`,
            pl: `calc(8px + var(${CHIP_GROW_LEFT}, 0px))`,
            pr: `calc(8px + var(${CHIP_GROW_RIGHT}, 0px))`,
            zIndex: 1,
          }}
        >
          {corner}
        </OperationChip>
      )}
      {!row && (
        <>
          {leadBox}
          {formulaBox}
        </>
      )}
    </Paper>
  )
}
