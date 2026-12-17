import type { KeyboardEvent, MouseEvent, ReactNode } from 'react'
import { Link } from '@mui/material'
import type { ViewContext } from './CalcView'
import { jumpToDefinition } from './jump'
import { useInputJump, useOpenedCard } from './view-node'

/**
 * A link from a symbol in a box's formula to the box it stands for. That box is one of the inputs of the box the
 * formula is in: its inputs are opened if they were closed, and the box is scrolled to and flashed, in the same
 * drawing. Only a formula drawn on its own, outside a box, goes to where the calculation is defined (ctx.onRef, or
 * the first definition on the page).
 */
export function RefLink<L>({ id, ctx, children }: { id: string; ctx: Pick<ViewContext<L>, 'onRef' | 'refLabel'>; children: ReactNode }) {
  const showInput = useInputJump()
  const opened = useOpenedCard()
  const go = (e: MouseEvent | KeyboardEvent) => {
    e.stopPropagation()
    if (showInput?.(id)) return
    // In a card opened on its own, the definition is on the page behind it: the card closes, so the page shows.
    opened?.close?.()
    if (ctx.onRef) ctx.onRef(id)
    else jumpToDefinition(id)
  }
  // A span rather than a button, so a long title wraps like the text around it.
  return (
    <Link
      component="span"
      role="button"
      tabIndex={0}
      underline="hover"
      title={ctx.refLabel ?? 'Go to its box'}
      // Marked for checks over a whole view: this row of a formula opens the box it stands for.
      data-ref={id}
      onClick={go}
      onKeyDown={(e: KeyboardEvent) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          go(e)
        }
      }}
      sx={{ cursor: 'pointer', fontWeight: 600 }}
    >
      {children}
    </Link>
  )
}
