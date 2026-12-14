import { Box, Typography } from '@mui/material'
import { evaluateTrees } from '@repo/calc'
import { CalcTreeView, Legend, NestRoot } from '@repo/calc-view'
import { useI18n } from '../i18n'
import type { Model, Values } from '../model/types'
import { useCalcContext } from './calcContext'

/** The counts above the tabs (people, guns), each drawn as its own calculation tree. */
export default function FactsSection({ model, values, onOpen }: { model: Model; values: Values; onOpen?: (id: string) => void }) {
  const { t, ui } = useI18n()
  const ctx = useCalcContext(model, values, onOpen)
  if (!model.facts) return null
  const results = evaluateTrees(
    model.facts.flatMap((s) => s.trees),
    values,
  )
  return (
    <Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        {ui.factsNote}
      </Typography>
      <Legend title={ui.legendTitle} labels={ui.legend} operators={ui.operators} sx={{ display: 'inline-block', mb: 2 }} />
      {model.facts.map((s, n) => (
        <Box key={n} sx={{ mb: 3 }}>
          <Typography variant="h3" sx={{ mb: 1 }}>
            {t(s.title)}
          </Typography>
          <Box
            sx={{
              display: 'grid',
              gap: 2,
              gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: s.columns ?? (s.trees.length > 1 ? 'minmax(0, 2fr) minmax(0, 1fr)' : 'minmax(0, 1fr)') },
              alignItems: 'start',
            }}
          >
            {s.trees.map((tree) => (
              <NestRoot key={tree.id}>
                <CalcTreeView result={results[tree.id]} ctx={{ ...ctx, folded: (id) => !!s.folded?.includes(id) }} />
              </NestRoot>
            ))}
          </Box>
        </Box>
      ))}
    </Box>
  )
}
