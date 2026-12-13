import type { KeyboardEvent, MouseEvent, ReactNode } from 'react'
import { Link } from '@mui/material'
import type { ViewContext } from './CalcView'
import { jumpToDefinition } from './jump'

/** A link to another tree's (or a named step's) definition. */
export function RefLink<L>({ id, ctx, children }: { id: string; ctx: ViewContext<L>; children: ReactNode }) {
  const go = (e: MouseEvent | KeyboardEvent) => {
    e.stopPropagation()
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
      color="primary"
      title={ctx.refLabel ?? 'Go to its definition'}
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
