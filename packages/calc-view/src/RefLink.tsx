import type { KeyboardEvent, MouseEvent } from 'react'
import { ButtonBase } from '@mui/material'
import type { ViewContext } from './CalcView'
import { jumpToDefinition } from './jump'
import { useInputJump, useOpenedCard } from './view-node'

/**
 * A button on a row of a box's formula that goes to the box its symbol stands for. That box is one of the inputs of the box the
 * formula is in: its inputs are opened if they were closed, and the box is scrolled to and flashed, in the same
 * drawing. Only a formula drawn on its own, outside a box, goes to where the calculation is defined (ctx.onRef, or
 * the first definition on the page).
 */
export function RefLink<L>({ id, ctx }: { id: string; ctx: Pick<ViewContext<L>, 'onRef' | 'refLabel'> }) {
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
  // A small link button after what the symbol stands for (the symbol itself is plain maths, Johannes 18 Dec 2026): a curved
  // arrow (his pick of six, 18 Dec 2026).
  return (
    <ButtonBase
      title={ctx.refLabel ?? 'Go to its box'}
      aria-label={ctx.refLabel ?? 'Go to its box'}
      // Marked for checks over a whole view: this row of a formula opens the box it stands for.
      data-ref={id}
      onClick={go}
      sx={{ ml: 0.5, width: 20, height: 20, borderRadius: 1, verticalAlign: 'middle', color: 'text.secondary', '&:hover': { bgcolor: 'action.hover', color: 'text.primary' } }}
    >
      <svg width={14} height={14} viewBox="0 0 24 24" aria-hidden="true">
        <path fill="currentColor" d="M21 11l-6-6v5H8c-2.76 0-5 2.24-5 5v4h2v-4c0-1.65 1.35-3 3-3h7v5z" />
      </svg>
    </ButtonBase>
  )
}
