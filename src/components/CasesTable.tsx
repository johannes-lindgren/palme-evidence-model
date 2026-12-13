import { useState } from 'react'
import { Box, FormControlLabel, Switch, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material'
import { useI18n } from '../i18n'
import { CASES, isPlot, likePalme } from '../library/cases'

/** The list of attacks on well-known people since 1900, all of them or only those like Palme's. */
export default function CasesTable({ onlyLikePalme }: { onlyLikePalme?: boolean }) {
  const { ui } = useI18n()
  const c = ui.cases
  const [only, setOnly] = useState(!!onlyLikePalme)
  const rows = CASES.filter((x) => !only || likePalme(x)).sort((a, b) => a.year - b.year)
  return (
    <Box sx={{ mt: 1 }}>
      <FormControlLabel control={<Switch size="small" checked={only} onChange={() => setOnly((o) => !o)} />} label={c.onlyLikePalme} />
      <Typography variant="body2" sx={{ mb: 1 }}>
        {c.count(rows.length, rows.filter(isPlot).length)}
      </Typography>
      <Box sx={{ overflowX: 'auto' }}>
        <Table size="small" sx={{ '& td, & th': { px: 1, py: 0.5, verticalAlign: 'top' } }}>
          <TableHead>
            <TableRow>
              {(['year', 'target', 'country', 'role', 'setting', 'guard', 'weapon', 'outcome', 'cls', 'note'] as const).map((k) => (
                <TableCell key={k}>{c.head[k]}</TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((x) => (
              <TableRow key={`${x.year}-${x.target}`}>
                <TableCell>{x.year}</TableCell>
                <TableCell>{x.target}</TableCell>
                <TableCell>{x.country}</TableCell>
                <TableCell>{x.role}</TableCell>
                <TableCell>{c.setting[x.setting] ?? x.setting}</TableCell>
                <TableCell>{c.guard[x.guard] ?? x.guard}</TableCell>
                <TableCell>{c.weapon[x.weapon] ?? x.weapon}</TableCell>
                <TableCell>{c.outcome[x.outcome] ?? x.outcome}</TableCell>
                <TableCell>
                  {c.cls[x.cls] ?? x.cls}
                  {x.cert !== 'H' && ` (${c.disputed})`}
                </TableCell>
                <TableCell sx={{ minWidth: 240 }}>{x.note}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Box>
      <Typography variant="caption" color="text.secondary">
        {c.englishOnly}
      </Typography>
    </Box>
  )
}
