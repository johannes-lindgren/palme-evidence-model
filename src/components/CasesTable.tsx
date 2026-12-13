import { useState } from 'react'
import { Box, FormControlLabel, Switch, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material'
import { useI18n } from '../i18n'
import { CASES, isPlot, likePalme } from '../library/cases'

/** The list of attacks on well-known people since 1900, all of them or only those like Palme's. */
export default function CasesTable({ onlyLikePalme }: { onlyLikePalme?: boolean }) {
  const { ui, lang } = useI18n()
  const c = ui.cases
  const sv = lang === 'sv'
  const [only, setOnly] = useState(!!onlyLikePalme)
  const rows = CASES.filter((x) => !only || likePalme(x)).sort((a, b) => a.year - b.year)
  return (
    <Box sx={{ mt: 1 }}>
      <FormControlLabel control={<Switch size="small" checked={only} onChange={() => setOnly((o) => !o)} />} label={c.onlyLikePalme} />
      <Typography variant="body2" sx={{ mb: 1 }}>
        {c.count(rows.length, rows.filter(isPlot).length)}
      </Typography>
      {/* Every column wraps, so the table fits the dialog; it scrolls sideways only on a narrow screen. */}
      <Box sx={{ overflowX: 'auto' }}>
        <Table size="small" sx={{ minWidth: 720, '& td, & th': { px: 0.75, py: 0.5, verticalAlign: 'top', fontSize: '0.8rem' } }}>
          <TableHead>
            <TableRow>
              {(['year', 'target', 'country', 'role', 'setting', 'guard', 'weapon', 'outcome', 'cls', 'note'] as const).map((k) => (
                <TableCell key={k} sx={k === 'note' ? { width: '28%' } : undefined}>
                  {c.head[k]}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((x) => (
              <TableRow key={`${x.year}-${x.target}`}>
                <TableCell>{x.year}</TableCell>
                <TableCell>{x.target}</TableCell>
                <TableCell>{sv ? x.country_sv : x.country}</TableCell>
                <TableCell>{sv ? x.role_sv : x.role}</TableCell>
                <TableCell>{c.setting[x.setting] ?? x.setting}</TableCell>
                <TableCell>{c.guard[x.guard] ?? x.guard}</TableCell>
                <TableCell>{c.weapon[x.weapon] ?? x.weapon}</TableCell>
                <TableCell>{c.outcome[x.outcome] ?? x.outcome}</TableCell>
                <TableCell>
                  {c.cls[x.cls] ?? x.cls}
                  {x.cert !== 'H' && ` (${c.disputed})`}
                </TableCell>
                <TableCell>{sv ? x.note_sv : x.note}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Box>
    </Box>
  )
}
