import type { StepResult } from '@repo/calc'
import type { ViewContext } from './CalcView'

const SYMBOL = { times: '×', divide: '÷', plus: '+', minus: '−', min: 'min', max: 'max' } as const

/** What the step does to the running value, e.g. "× 483" or "÷ 1.4%"; nothing for a starting value or a sum. */
export function operation<L>(r: StepResult<L>, ctx: ViewContext<L>): string | undefined {
  const s = r.step
  if (s.op === 'reciprocal') return '1 ÷'
  if (s.op === 'square') return 'x²'
  if (s.op === 'sqrt') return '√'
  if (s.op === 'normal' || s.op === 'beta' || s.op === 'ifUnknown') return undefined
  // Σ, Π and share have their chip from the operator itself (GraphOpChip).
  if (s.op === 'start' || s.op === 'sum' || s.op === 'product' || s.op === 'share' || s.op === 'average' || r.operand === undefined) return undefined
  // Another tree's result keeps its unit (1.4%); anything else is a plain number, written a little more exactly (unit 'operand').
  const shown = r.ref && !r.ref.oneMinus ? ctx.format(r.operand, r.ref.unit) : ctx.format(r.operand, 'operand')
  return `${SYMBOL[s.op]} ${shown}`
}
