import type { ChainResult } from '@palme/calc'
import { Branches, StepBox, type Block, type ViewContext } from './CalcView'

/** A chain as blocks: one box per step, each with the value after it. */
export function chainBlocks<L>(r: ChainResult<L>, ctx: ViewContext<L>): Block[] {
  return r.steps.map((s, n) => ({
    out: ctx.format(s.value, s.unit),
    node: s.branches ? <Branches key={n} r={s} ctx={ctx} /> : <StepBox key={n} r={s} ctx={ctx} />,
  }))
}
