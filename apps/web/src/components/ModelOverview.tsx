import type { ReactNode } from 'react'
import { Box, Typography } from '@mui/material'
import { Connector, Fork, NestRoot, Tex, TreeNode } from '@repo/calc-view'
import { useI18n } from '../i18n'
import ParamsCard from './ParamsCard'
import type { Model, Status } from '../model/types'

const ORDER: Status[] = ['sourced', 'standin', 'rough', 'guess', 'check', 'needed']

/**
 * How the model works, as a schematic in the trees' own style: one box holding all the inputs (not an
 * arrow per input), one arrow into the model (starting probability and evidence, joined by normalise),
 * one arrow out to an output box for the probability of each case. It explains the model and shows no results;
 * those are further down the page. The counts come from the model, so they stay true.
 */
export default function ModelOverview({ model, scenario }: { model: Model; scenario?: ReactNode }) {
  const { ui } = useI18n()
  const o = ui.overview
  const counts = ORDER.map((s) => [s, model.inputs.filter((i) => i.status === s).length] as const).filter(([, n]) => n > 0)
  const card = { flex: 1 }
  return (
    <Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2, maxWidth: 760 }}>
        {o.intro}
      </Typography>
      <NestRoot>
        <Box sx={{ maxWidth: 760, mx: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <ParamsCard title={o.inputs} description={o.inputsText} scenario={scenario}>
            <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center' }}>
              {counts.map(([s, n]) => `${n} ${ui.status[s]}`).join(' · ')}
            </Typography>
          </ParamsCard>
          <Connector />
          <TreeNode
            exit
            title={o.model}
            description={o.modelText}
            inside={
              <Fork
                branches={[
                  { node: <TreeNode value title={o.start} description={o.startText} sx={card} /> },
                  { node: <TreeNode value title={o.evidence} description={o.evidenceText} sx={card} /> },
                ]}
                join={<TreeNode arrowsBeside corner={<Box component="span" sx={{ fontSize: '1.1rem', lineHeight: 1 }}><Tex latex={ui.shareChip} /></Box>} title={o.result} description={o.resultText} />}
              />
            }
          />
          <Connector />
          <TreeNode value title={o.output} description={o.outputText} />
        </Box>
      </NestRoot>
    </Box>
  )
}
