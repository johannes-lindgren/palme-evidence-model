import { Box, Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material'
import { useI18n } from '../i18n'
import { branchTotals, type Result } from '../model/bayes'
import type { Model } from '../model/types'

/** The result as conditional: per leaf and branch, with what it rests on next to it (handover §0 item 10). */
export default function ResultPanel({ model, result }: { model: Model; result: Result }) {
  const { t, ui, f } = useI18n()
  const branches = branchTotals(model, result.posterior)
  return (
    <Stack direction={{ xs: 'column', md: 'row' }} spacing={3}>
      <Box sx={{ flex: 1 }}>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
          {ui.ifAssumptions}
        </Typography>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>{ui.who}</TableCell>
              <TableCell align="right">{ui.atStart}</TableCell>
              <TableCell align="right">{ui.afterEvidence}</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {model.branches.map((b) => [
              <TableRow key={b.id} sx={{ bgcolor: 'action.hover' }}>
                <TableCell sx={{ fontWeight: 600 }}>
                  {t(b.name)}, {ui.total}
                </TableCell>
                <TableCell align="right">{f.chance(branchTotals(model, result.prior)[b.id])}</TableCell>
                <TableCell align="right" sx={{ fontWeight: 600 }}>
                  {f.chance(branches[b.id])}
                </TableCell>
              </TableRow>,
              ...model.hypotheses
                .filter((h) => h.branch === b.id)
                .map((h) => (
                  <TableRow key={h.id}>
                    <TableCell sx={{ pl: 3 }}>{t(h.name)}</TableCell>
                    <TableCell align="right">{f.chance(result.prior[h.id])}</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 600 }}>
                      {f.chance(result.posterior[h.id])}
                    </TableCell>
                  </TableRow>
                )),
            ])}
          </TableBody>
        </Table>
      </Box>
      <Box sx={{ flex: 1 }}>
        <Assumptions model={model} />
      </Box>
    </Stack>
  )
}

/** What the result rests on (handover §0.10). */
export function Assumptions({ model }: { model: Model }) {
  const { t, ui } = useI18n()
  if (model.assumptions.length === 0) return null
  return (
    <Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
        {ui.restsOnHeading}
      </Typography>
      <Box component="ol" sx={{ m: 0, pl: 3 }}>
        {model.assumptions.map((a, i) => (
          <Typography key={i} component="li" variant="body2" sx={{ mb: 0.5 }}>
            {t(a)}
          </Typography>
        ))}
      </Box>
    </Box>
  )
}
