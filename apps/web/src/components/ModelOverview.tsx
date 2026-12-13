import { Box, Typography } from '@mui/material'
import { Connector, Fork, NestRoot, TreeNode } from '@repo/calc-view'
import { useI18n } from '../i18n'
import type { Model, Status } from '../model/types'

const ORDER: Status[] = ['sourced', 'standin', 'rough', 'guess', 'check', 'needed']

/**
 * How the model works, as a schematic in the trees' own style: one box holding all the inputs (not an
 * arrow per input), one arrow into the model (starting probability and evidence, joined by normalise),
 * one arrow out to the probability of each case. The counts come from the model, so they stay true.
 */
export default function ModelOverview({ model }: { model: Model }) {
  const { ui } = useI18n()
  const o = ui.overview
  const counts = ORDER.map((s) => [s, model.inputs.filter((i) => i.status === s).length] as const).filter(([, n]) => n > 0)
  const evidence = model.items.filter((i) => i.set === 'A' && i.breakdown).length
  const card = { flex: 1 }
  return (
    <Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2, maxWidth: 760 }}>
        {o.intro}
      </Typography>
      <NestRoot>
        <Box sx={{ maxWidth: 760, mx: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <TreeNode
            value
            title={o.inputs}
            description={o.inputsText(model.inputs.length)}
            body={
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                {counts.map(([s, n]) => `${n} ${ui.status[s]}`).join(' · ')}
              </Typography>
            }
          />
          <Connector />
          <TreeNode
            title={o.model}
            inside={
              <Fork
                branches={[
                  { node: <TreeNode value title={o.start} description={o.startText} sx={card} /> },
                  { node: <TreeNode value title={o.evidence} description={o.evidenceText(evidence)} sx={card} /> },
                ]}
                join={<TreeNode arrowsBeside corner={ui.shareChip} title={o.result} description={o.resultText(model.hypotheses.length)} />}
              />
            }
          />
        </Box>
      </NestRoot>
    </Box>
  )
}
