import type { ReactNode } from 'react'
import { Box, Stack, Typography } from '@mui/material'
import { refsFrom, refsIn } from '@repo/calc'
import { CalcTreeView, chainNode, Legend, NestRoot, NodeTree } from '@repo/calc-view'
import { useI18n } from '../i18n'
import { likelihoodId } from '../model/ast'
import { chainOf, treesOf } from '../model/bayes'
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
    // Its own calculation: the chain, with the parts it starts from (and the shared calculations it uses) above it.
    const parts = treesOf(model, own.parts, values)
    body = <NodeTree root={chainNode(chainOf(model, own.chain, values, refsFrom({ ...facts, ...parts })), ctx, `${item.id}:${hypId}`)} />
  } else {
    // The shared calculations its likelihood uses.
    const tree = item.counted ? model.trees.find((x) => x.id === likelihoodId(item.id, h.id)) : undefined
    const ids = tree ? [...refsIn(tree)].filter((id) => facts[id]) : []
    if (ids.length === 0) return null
    body = (
      <Stack spacing={2}>
        {ids
          .filter((id) => facts[id])
          .map((id) => (
            <CalcTreeView key={id} result={facts[id]} ctx={ctx} />
          ))}
      </Stack>
    )
  }
  return (
    <Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 0.75 }}>
        {ui.howWorkedOut}
      </Typography>
      <Legend title={ui.legendTitle} labels={ui.legend} operators={ui.operators} sx={{ display: 'inline-block', mb: 2 }} />
      <NestRoot>{body}</NestRoot>
    </Box>
  )
}
