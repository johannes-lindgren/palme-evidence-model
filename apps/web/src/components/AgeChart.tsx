import { Box, Link, Table, TableBody, TableCell, TableHead, TableRow, Typography, useTheme } from '@mui/material'
import { useI18n } from '../i18n'
import { density, fromPoint, fromRange } from '@repo/math'
import { refsFrom } from '@repo/calc'
import { partId } from '../model/ast'
import { modelResults } from '../model/bayes'
import type { Model, Values } from '../model/types'
import { WITNESS_AGES } from '../data/witnessAges'

const W = 640
const H = 250
const PAD = { left: 16, right: 16, top: 62, bottom: 56 }
const FROM = 20
const TO = 60

/**
 * The witnesses' description of the gunman's age as a normal curve (mean and standard deviation),
 * with each witness's estimate as a dot and each suspect's age as a line. Under it, the witnesses.
 */
export default function AgeChart({ model, values }: { model: Model; values: Values }) {
  const { t, ui, f } = useI18n()
  const theme = useTheme()
  // Every number from the model's age calculation: one witness's error, the witnesses together, each suspect's apparent age.
  const node = refsFrom(modelResults(model, values))
  const age = (scope: string, id: string) => {
    const r = node(partId('age', scope, id))
    return r.ok ? r.value : NaN
  }
  const sd = age('andersson', 'witness_error_sd')
  const x = (age: number) => PAD.left + ((age - FROM) / (TO - FROM)) * (W - PAD.left - PAD.right)
  const base = H - PAD.bottom
  const ages = Array.from({ length: 401 }, (_, i) => FROM + (i * (TO - FROM)) / 400)
  // Each witness's bell, area 1; all of them together, also area 1.
  const ests = WITNESS_AGES.map((w) => ({ w, e: w.about !== undefined ? fromPoint(w.about, sd) : fromRange(w.from!, w.to!, sd) }))
  const together = { centre: age('andersson', 'witness_centre'), sd: age('andersson', 'witness_sd') }
  // Nothing to draw without the witnesses' error, or the witnesses together.
  if (!(sd > 0 && together.sd > 0 && Number.isFinite(together.centre))) return null
  const peakAt = together.centre
  const top = density(together, together.centre)
  const y = (d: number) => base - (d / top) * (base - PAD.top)
  const path = (ds: number[]) => ds.map((d, i) => `${i ? 'L' : 'M'}${x(ages[i])},${y(d)}`).join(' ')
  const combined = ages.map((a) => density(together, a))
  const witnessCurves = ests.map(({ e }) => path(ages.map((a) => density(e, a))))

  // Witness ranges under the axis, one row each.
  const bars = WITNESS_AGES.map((w, i) => ({ w, a: w.about ?? w.from!, b: w.about ?? w.to!, cy: base + 26 + i * 7 }))
  const suspects = [
    { name: 'Andersson', age: age('andersson', 'apparent_age') },
    { name: 'Pettersson', age: age('pettersson', 'apparent_age') },
    { name: 'Engström', age: age('engstrom', 'apparent_age') },
  ]
    .filter((s) => Number.isFinite(s.age))
    .sort((a, b) => a.age - b.age)
  // Suspect labels in two rows, so close ages don't overlap: a label drops a row when it is near the one before.
  const labelled = suspects.reduce<{ name: string; age: number; ly: number; row: number }[]>((out, s) => {
    const prev = out[out.length - 1]
    const row = prev && x(s.age) - x(prev.age) < 90 ? 1 - prev.row : 0
    return [...out, { ...s, row, ly: 32 + row * 14 }]
  }, [])

  const ink = theme.palette.text.primary
  const muted = theme.palette.text.secondary
  const line = theme.palette.primary.main
  const years = (a: number) =>
    f
      .round(a, 1)
      .replace(/([.,]\d*?)0+$/, '$1')
      .replace(/[.,]$/, '')

  return (
    <Box>
      <Typography variant="body2" sx={{ fontWeight: 600 }}>
        {ui.ageChartTitle}
      </Typography>
      <Typography variant="caption" color="text.secondary" component="div">
        {ui.ageChartNote(years(sd), years(together.sd))}
      </Typography>
      <Box component="svg" viewBox={`0 0 ${W} ${H + 7 * Math.max(0, bars.length - 3)}`} role="img" aria-label={ui.ageChartTitle} sx={{ width: '100%', maxWidth: W, display: 'block', mt: 1 }}>
        {/* each witness, area 1; then all together */}
        {witnessCurves.map((p, i) => (
          <path key={i} d={p} fill="none" stroke={muted} strokeWidth={1} opacity={0.6} />
        ))}
        <path d={path(combined)} fill="none" stroke={line} strokeWidth={2} />
        {/* axis with ticks every 5 years */}
        <line x1={x(FROM)} x2={x(TO)} y1={base} y2={base} stroke={muted} strokeWidth={1} />
        {Array.from({ length: (TO - FROM) / 5 + 1 }, (_, i) => FROM + i * 5).map((a) => (
          <g key={a}>
            <line x1={x(a)} x2={x(a)} y1={base} y2={base + 4} stroke={muted} />
            <text x={x(a)} y={base + 15} fontSize={11} textAnchor="middle" fill={muted}>
              {a}
            </text>
          </g>
        ))}
        {/* peak */}
        <line x1={x(peakAt)} x2={x(peakAt)} y1={PAD.top - 4} y2={base} stroke={ink} strokeWidth={1.5} />
        <text x={x(peakAt)} y={14} fontSize={12} textAnchor="middle" fill={ink} fontWeight={700}>
          {ui.agePeak(years(peakAt))}
        </text>
        {/* suspects */}
        {labelled.map((s) => (
          <g key={s.name}>
            <title>{`${s.name}: ${years(s.age)}`}</title>
            <line x1={x(s.age)} x2={x(s.age)} y1={s.ly + 4} y2={base} stroke={muted} strokeWidth={1.5} strokeDasharray="4 3" />
            <text x={x(s.age)} y={s.ly} fontSize={11} textAnchor="middle" fill={ink}>
              {`${s.name} ${years(s.age)}`}
            </text>
          </g>
        ))}
        {/* witnesses' ranges */}
        {bars.map(({ w, a, b, cy }) => (
          <line key={w.name} x1={x(a)} x2={x(b)} y1={cy} y2={cy} stroke={ink} strokeWidth={3} strokeLinecap="round">
            <title>{`${w.name}: ${w.said}`}</title>
          </line>
        ))}
        <text x={x(FROM)} y={base + 30} fontSize={11} fill={muted}>
          {ui.ageWitnessDots}
        </text>
      </Box>
      <Table size="small" sx={{ mt: 1, '& td, & th': { px: 1, py: 0.5 }, width: 'auto' }}>
        <TableHead>
          <TableRow>
            <TableCell>{ui.witness}</TableCell>
            <TableCell>{ui.ageSaid}</TableCell>
            <TableCell>{ui.ageSaw}</TableCell>
            <TableCell align="right">{ui.ageCounted}</TableCell>
            <TableCell align="right">{ui.ageOffBy}</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {ests.map(({ w, e }) => (
            <TableRow key={w.name}>
              <TableCell>
                <Link href={w.url} target="_blank" rel="noreferrer">
                  {w.name}
                </Link>{' '}
                <Typography component="span" variant="caption" color="text.secondary">
                  {w.record}
                </Typography>
              </TableCell>
              <TableCell>{w.said}</TableCell>
              <TableCell>{t(w.saw)}</TableCell>
              <TableCell align="right">{years(e.centre)}</TableCell>
              <TableCell align="right">{years(e.sd)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Box>
  )
}
