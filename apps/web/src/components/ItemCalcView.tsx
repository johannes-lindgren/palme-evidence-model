import type { ReactNode } from 'react'
import { Box, Typography } from '@mui/material'
import { evaluateChain, evaluateTrees, refsFrom } from '@repo/calc'
import { CalcTreeView, chainBlocks, Column, Legend, NestRoot } from '@repo/calc-view'
import { useI18n } from '../i18n'
import { calcsOf } from '../model/terms'
import type { EvidenceItem, Model, Values } from '../model/types'
import { useCalcContext } from './calcContext'
import { sharedResults } from './sharedCalcs'

/**
 * How a piece of evidence is worked out for one person, in full: its own calculation (the age: what the
 * witnesses said, how unsure they are, how well he fits) or the shared calculations it uses. Each part
 * can be switched between boxes and a formula. The suspect's tree only shows the pieces and their values.
 */
export default function ItemCalcView({ model, values, item, hypId, onOpen }: { model: Model; values: Values; item: EvidenceItem; hypId: string; onOpen?: (id: string) => void }) {
  const { ui } = useI18n()
  const ctx = useCalcContext(model, values, onOpen)
  const h = model.hypotheses.find((x) => x.id === hypId)
  if (!h) return null
  const facts = sharedResults(model, values)
  const own = model.itemCalc?.(item.id, h.suspect ?? h.id, values)
  let body: ReactNode = null
  if (own) {
    const parts = evaluateTrees(own.parts, values)
    const first = own.chain.steps[0]
    const last = own.parts[own.parts.length - 1]
    // A chain that starts from the last part's result just continues it: no box for the start.
    const continues = first?.op === 'start' && typeof first.value === 'object' && 'ref' in first.value && first.value.ref === last?.id
    const chain = chainBlocks(evaluateChain(own.chain, values, refsFrom({ ...facts, ...parts })), ctx).slice(continues ? 1 : 0)
    body = (
      <Column
        blocks={[...own.parts.map((p) => ({ node: <CalcTreeView key={p.id} result={parts[p.id]} ctx={ctx} hideResult />, out: ctx.format(parts[p.id].value, parts[p.id].unit) })), ...chain]}
      />
    )
  } else {
    let ids: string[] = []
    try {
      const term = item.breakdown?.(values)[h.id]
      ids = term ? [...calcsOf(term)] : []
    } catch {
      ids = []
    }
    if (ids.length === 0) return null
    body = (
      <Column blocks={ids.filter((id) => facts[id]).map((id) => ({ node: <CalcTreeView key={id} result={facts[id]} ctx={ctx} />, out: undefined }))} />
    )
  }
  return (
    <Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 0.75 }}>
        {ui.howWorkedOut}
      </Typography>
      <Legend title={ui.legendTitle} labels={{ ...ui.legend, product: undefined }} sx={{ display: 'inline-block', mb: 2 }} />
      <NestRoot>{body}</NestRoot>
    </Box>
  )
}
