import { Typography } from '@mui/material'
import type { Vector } from '@repo/calc'
import type { ViewContext } from './CalcView'

/** A vector, as the app writes it, or its title and size. */
export function VectorInfo<L>({ v, ctx }: { v: Vector<L>; ctx: ViewContext<L> }) {
  if (ctx.vector) return <>{ctx.vector(v)}</>
  return (
    <Typography variant="caption" color="text.secondary" component="div" sx={{ lineHeight: 1.5 }}>
      {ctx.label(v.title)}: <b>{v.entries.length}</b>
    </Typography>
  )
}
