import type { ChainResult, StepResult } from '@repo/calc'
import { Branches, StepBox, type Block, type ViewContext } from './CalcView'

/** The step computes its value from the one coming in (an operation), rather than being a value card: a start, a sum, an average. */
export const computes = <L,>(s: StepResult<L> | undefined): boolean =>
  !!s && !s.branches && s.step.op !== 'start' && s.step.op !== 'sum' && s.step.op !== 'product' && s.step.op !== 'share' && s.step.op !== 'average'

/** A chain as blocks: one box per step, each with the value after it. */
export function chainBlocks<L>(r: ChainResult<L>, ctx: ViewContext<L>): Block[] {
  return r.steps.map((s, n) => ({
    out: ctx.format(s.value, s.unit),
    // An operation's value is computed: on the arrow, clear of the box.
    between: computes(s),
    node: s.branches ? <Branches key={n} r={s} ctx={ctx} /> : <StepBox key={n} r={s} ctx={ctx} />,
  }))
}
