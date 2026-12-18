import { createContext, useRef, type InputHTMLAttributes, type KeyboardEvent, type ReactNode } from 'react'
import { Box, Paper, Typography, type Theme } from '@mui/material'
import { cornerSx, InFork, Level, useNest } from './nest'
import { Rolling } from './Rolling'
import { BADGE_HEIGHT, BADGE_OVERLAP, BADGE_SIDE } from './node'

/** The colour of a line or an arrow: red where the value it carries is an error. */
export const lineColor = (error?: boolean) => (error ? 'error.main' : 'text.secondary')

/** The pencil, as drawn on every edit button and on every number you can type in. */
export function PencilIcon({ size = 14 }: { size?: number | string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z" />
    </svg>
  )
}

/**
 * A number typed in place, in the font around it: exactly as wide as its text (a hidden copy of the text sizes the cell
 * the field fills; a width in ch was wider than "100,000"), with a faint dotted underline. On a value badge the badge
 * is the field's frame instead (see ValueBadge `editable`). The app gives it its behaviour; the legend draws it as is.
 */
export function InlineField({ value, invalid, ...input }: { value: string; /** Red: not a value it can have. */ invalid?: boolean } & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'size' | 'color'>) {
  return (
    <Box component="span" data-inline-field sx={{ display: 'inline-grid', '& > *': { gridArea: '1 / 1' } }}>
      <Box component="span" aria-hidden sx={{ visibility: 'hidden', whiteSpace: 'pre', font: 'inherit', fontWeight: 700, px: '1px' }}>
        {value || ' '}
      </Box>
      <Box
        component="input"
        value={value}
        {...(input as object)}
        sx={{
          font: 'inherit',
          fontWeight: 700,
          letterSpacing: 'inherit',
          color: invalid ? 'error.main' : 'text.primary',
          bgcolor: 'transparent',
          border: 0,
          borderBottom: '1px dotted',
          borderColor: invalid ? 'error.main' : 'text.disabled',
          borderRadius: 0,
          p: 0,
          m: 0,
          // Adds nothing to the cell's width of itself (a field has a width of its own even at size 1), then fills it.
          width: 0,
          minWidth: '100%',
          textAlign: 'left',
          outline: 'none',
          '&:hover': { borderColor: 'text.secondary' },
          '&:focus': { borderBottom: '1px solid', borderColor: invalid ? 'error.main' : 'primary.main', bgcolor: 'action.hover' },
        }}
      />
    </Box>
  )
}

/**
 * A value, as a badge. On the bottom edge of the value card it comes from (half over the card, half
 * below), so you see where the value originates; or, with `between`, on the arrow, clear of the card:
 * a value an operation computed.
 */
export function ValueBadge({
  label,
  between,
  error,
  editable,
}: {
  label: ReactNode
  between?: boolean
  /** There is no value: the label says what went wrong. */
  error?: boolean
  /** It is a number you can type in (the label is its field): the badge as any value's, with a pencil in it, and the
   * hover and focus of the app's text fields (Johannes, 17 Dec 2026). Pressed anywhere, the cursor goes into the field. */
  editable?: boolean
}) {
  const ref = useRef<HTMLSpanElement>(null)
  return (
    <Typography
      // Typography's types take no ref beside a component chosen at run time.
      ref={ref as never}
      component={editable ? 'label' : 'div'}
      data-editable={editable || undefined}
      // Marked for checks over a whole view: a value, on the bottom edge of the card it comes from (or on an arrow).
      data-value-badge
      data-error={error || undefined}
      sx={{
        position: 'relative',
        zIndex: 1,
        mt: between ? 0 : `${-BADGE_OVERLAP}px`,
        // Room on either side: the box it sits on is never just as wide as the badge, but a little wider.
        mx: `${BADGE_SIDE}px`,
        height: BADGE_HEIGHT,
        boxSizing: 'border-box',
        display: 'flex',
        alignItems: 'center',
        px: { xs: 0.75, sm: 1.25 },
        border: 1,
        borderColor: lineColor(error),
        borderRadius: 1,
        bgcolor: error ? 'error.main' : 'background.paper',
        color: error ? 'error.contrastText' : undefined,
        fontWeight: 700,
        // The maths font, as in the formulas.
        fontFamily: 'KaTeX_Main, Times New Roman, serif',
        fontSize: { xs: '0.85rem', sm: '0.95rem' },
        lineHeight: 1,
        whiteSpace: 'nowrap',
        ...(editable && {
          gap: 0.25,
          cursor: 'text',
          // The badge is the field: it shows hover and focus as a text field does (a grey fill and darker outline on
          // hover, a thicker outline in the field colour while typing), so the field's own underline and focus fill are
          // not needed.
          '& input, & input:hover, & input:focus': { borderBottomColor: 'transparent', backgroundColor: 'transparent' },
          ...(!error && {
            // The hover fill of the app's buttons, laid over the badge's own white (the fill alone is see-through).
            '&:hover': {
              borderColor: 'text.primary',
              backgroundImage: (t: Theme) => `linear-gradient(${t.palette.action.selected}, ${t.palette.action.selected})`,
              '& [data-badge-pencil]': { color: 'text.primary' },
            },
            '&:focus-within': { borderColor: 'primary.main', boxShadow: (t: Theme) => `inset 0 0 0 1px ${t.palette.primary.main}` },
          }),
        }),
      }}
    >
      <Rolling fill={ref}>{label}</Rolling>
      {editable && (
        // As tall as the digits, and centred on them (not on the badge: the plain centre sat it a pixel low). In em, so it
        // follows the badge's font size on a phone too.
        <Box component="span" data-badge-pencil sx={{ display: 'inline-flex', position: 'relative', top: '-0.07em', color: error ? 'inherit' : 'text.secondary' }}>
          <PencilIcon size="0.8em" />
        </Box>
      )}
    </Typography>
  )
}

/** The arrowhead at the end of a line. */
export function ArrowHead({ error }: { error?: boolean }) {
  return (
    <Box component="svg" viewBox="0 0 14 9" sx={{ width: 14, height: 9, display: 'block', fill: (t) => (error ? t.palette.error.main : t.palette.text.secondary) }}>
      <path d="M0,0 L14,0 L7,9 z" />
    </Box>
  )
}

/**
 * The way from one box to the next: the value it carries as a badge on the upper box's bottom edge,
 * then a line with an arrow. With `between` (the upper box is an operation, the value computed) the
 * badge sits on the line instead, clear of the box. Without a head it ends at the badge: a result that
 * goes nowhere further.
 */
export function Connector({ label, head = true, between, error, editable }: { label?: ReactNode; head?: boolean; between?: boolean; /** It carries an error, not a value: red. */ error?: boolean; /** The value can be typed in on its badge. */ editable?: boolean }) {
  const bgcolor = lineColor(error)
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      {label && between && <Box sx={{ width: 2, height: 14, bgcolor }} />}
      {label ? <ValueBadge label={label} between={between} error={error} editable={editable} /> : <Box sx={{ width: 2, height: 28, bgcolor }} />}
      {label && head && <Box sx={{ width: 2, height: between ? 14 : 22, bgcolor }} />}
      {head && <ArrowHead error={error} />}
      {/* Room under a badge that ends the tree. */}
      {label && !head && <Box sx={{ height: 6 }} />}
    </Box>
  )
}

/** The backdrop's padding, in theme spacing: the room between its edge and the boxes on it. */
export const BACKDROP_PAD = { xs: 1, sm: 2 } as const

/** The padding at the backdrop's sides, in theme spacing, on a phone and from sm: the outermost fork reaches over it. */
export type SidePad = { xs: number; sm: number }
export const BackdropSide = createContext<SidePad>(BACKDROP_PAD)

/**
 * Where a calculation is drawn: white boxes on a grey backdrop. `bleed`: on a phone it takes the screen's whole width,
 * with no rounded corners (what it is drawn in gives it that width). Its padding stays: the outermost fork scrolls
 * across the whole width, out to the backdrop's edge, and keeps that padding inside, so scrolled all the way to one
 * side the boxes still have a little room (Johannes, 17 Dec 2026).
 */
export function NestRoot({ children, bleed }: { children: ReactNode; bleed?: boolean }) {
  const side: SidePad = BACKDROP_PAD
  return (
    <Level.Provider value={0}>
      <InFork.Provider value={false}>
        <BackdropSide.Provider value={side}>
          <Box data-calc-backdrop data-bleed={bleed || undefined} sx={{ bgcolor: 'action.hover', borderRadius: bleed ? { xs: 0, sm: 1 } : 1, py: BACKDROP_PAD, px: side }}>
            {children}
          </Box>
        </BackdropSide.Provider>
      </InFork.Provider>
    </Level.Provider>
  )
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
