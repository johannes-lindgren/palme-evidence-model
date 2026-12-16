import { Box, Typography } from '@mui/material'
import { inputsUsed } from '@repo/calc'
import { chainNode, Legend, NestRoot, NodeTree } from '@repo/calc-view'
import { useI18n } from '../i18n'
import { likelihoodId } from '../model/ast'
import { modelResults } from '../model/bayes'
import type { EvidenceItem, Model, Values } from '../model/types'
import { useCalcContext } from './calcContext'

/**
 * How a piece of evidence is worked out for one person, in full: the model's own calculation of its likelihood, with
 * every calculation it uses above it. Each part can be switched between boxes and a formula. Nothing to show when
 * the likelihood is one given number.
 */
export default function ItemCalcView({ model, values, item, hypId, onOpen }: { model: Model; values: Values; item: EvidenceItem; hypId: string; onOpen?: (id: string) => void }) {
  const { ui } = useI18n()
  const ctx = useCalcContext(model, values, onOpen)
  const calc = item.counted ? modelResults(model, values)[likelihoodId(item.id, hypId)] : undefined
  if (!calc) return null
  const root = chainNode(calc, ctx, `${item.id}:${hypId}`, {}, calc.tree.symbol)
  if (root.inputs.length === 0 && inputsUsed(calc).size === 0) return null
  return (
    <Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 0.75 }}>
        {ui.howWorkedOut}
      </Typography>
      <Legend title={ui.legendTitle} labels={ui.legend} operators={ui.operators} sx={{ display: 'inline-block', mb: 2 }} />
      <NestRoot>
        <NodeTree root={root} />
      </NestRoot>
    </Box>
  )
}
