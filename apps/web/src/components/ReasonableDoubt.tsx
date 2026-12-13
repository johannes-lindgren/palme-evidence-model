import { Fragment } from 'react'
import { Box, Link, Table, TableBody, TableCell, TableHead, TableRow, Typography, useTheme } from '@mui/material'
import { useI18n } from '../i18n'
import type { Result } from '../model/bayes'
import type { Model } from '../model/types'
import { DOUBT_LINKS, DOUBT_THRESHOLDS } from '../data/reasonableDoubt'

/** The scale: the doubt left, on a log scale, from 1 in 2 (50% sure) to 1 in 10,000 (99.99% sure). */
const W = 1000
const PAD = 24
const LO = Math.log10(2)
const HI = 4
const xOf = (doubt: number) => PAD + ((Math.log10(1 / Math.max(doubt, 1e-4)) - LO) / (HI - LO)) * (W - 2 * PAD)
const ROW = 30
const TICKS = [0.5, 0.1, 0.01, 0.001, 0.0001]

/** Whether a certainty p clears the bar t: yes, no, or on the line (doubts within about 10% of each other). */
const verdict = (doubt: number, t: number): 'yes' | 'no' | 'on' => (Math.abs(Math.log(doubt / (1 - t))) < 0.1 ? 'on' : doubt <= 1 - t ? 'yes' : 'no')

/**
 * Is it beyond reasonable doubt? Each named suspect's probability (all his cases: alone or in a plot) against the
 * certainty people have said the words mean. Courts give no number, so these are the numbers others have given.
 */
export default function ReasonableDoubt({ model, result, onPick }: { model: Model; result: Result; onPick?: (suspect: string) => void }) {
  const { t, ui, f } = useI18n()
  const theme = useTheme()
  const ink = theme.palette.text.primary
  const muted = theme.palette.text.secondary
  const link = theme.palette.primary.main

  // One row per named suspect; his chance sums all his cases, the doubt sums everyone else (so a tiny doubt survives rounding).
  const ids = [...new Set(model.hypotheses.flatMap((h) => (h.suspect ? [h.suspect] : [])))]
  const people = ids
    .map((id) => {
      const mine = (h: string) => model.hypotheses.find((x) => x.id === h)?.suspect === id
      const p = Object.entries(result.posterior).reduce((s, [h, q]) => (mine(h) ? s + q : s), 0)
      const doubt = Object.entries(result.posterior).reduce((s, [h, q]) => (mine(h) ? s : s + q), 0)
      return { id, name: t(model.hypotheses.find((h) => h.suspect === id)!.short), p, doubt }
    })
    .sort((a, b) => b.p - a.p)
  const onScale = people.filter((s) => s.p >= 0.5)
  const offScale = people.filter((s) => s.p < 0.5)

  const axis = DOUBT_THRESHOLDS.length * ROW + 24
  const H = axis + 100
  const name = (s: { id: string; name: string }) =>
    onPick ? (
      <Link component="button" onClick={() => onPick(s.id)} sx={{ fontWeight: 700, verticalAlign: 'baseline', fontSize: 'inherit' }}>
        {s.name}
      </Link>
    ) : (
      <b>{s.name}</b>
    )

  return (
    <Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1, maxWidth: 900 }}>
        {ui.doubt.lead}
      </Typography>
      <Box sx={{ overflowX: 'auto' }}>
        <Box component="svg" viewBox={`0 0 ${W} ${H}`} sx={{ width: '100%', minWidth: 720, display: 'block', fontFamily: theme.typography.fontFamily }} role="img" aria-label={ui.doubt.title}>
          {/* The bars to clear: dashed, from their label down to the scale. */}
          {DOUBT_THRESHOLDS.map((th, i) => {
            const x = xOf(1 - th.p)
            const y = 16 + i * ROW
            return (
              <g key={th.id}>
                <line x1={x} x2={x} y1={y + 6} y2={axis} stroke={muted} strokeOpacity={0.6} strokeDasharray="3 3" />
                <circle cx={x} cy={y - 4} r={3} fill={muted} />
                <text x={x + 8} y={y} fontSize={13} fill={ink}>
                  <a href={th.url} target="_blank" rel="noreferrer">
                    <tspan fontWeight={700} fill={link} textDecoration="underline">
                      {t(th.name)}
                    </tspan>
                  </a>
                  <tspan fontFamily="KaTeX_Main, Times New Roman, serif"> {f.chance(th.p)}</tspan>
                  <tspan fill={muted} fontSize={11}>
                    {'  ·  '}
                    {t(th.note)}
                  </tspan>
                </text>
              </g>
            )
          })}
          {/* The scale, with minor ticks so the log spacing shows. */}
          <line x1={PAD} x2={W - PAD} y1={axis} y2={axis} stroke={ink} strokeWidth={2} />
          {[1, 2, 3].flatMap((d) => [2, 3, 4, 5, 6, 7, 8, 9].map((k) => <line key={`${d}${k}`} x1={xOf((1 / (k * 10 ** d)) * 10)} x2={xOf((1 / (k * 10 ** d)) * 10)} y1={axis} y2={axis + 4} stroke={muted} />))}
          {TICKS.map((d, i) => {
            const x = xOf(d)
            const anchor = i === 0 ? 'start' : i === TICKS.length - 1 ? 'end' : 'middle'
            return (
              <g key={d}>
                <line x1={x} x2={x} y1={axis} y2={axis + 7} stroke={ink} />
                <text x={x} y={axis + 22} fontSize={12} fill={ink} textAnchor={anchor}>
                  {f.chance(1 - d)}
                </text>
                <text x={x} y={axis + 37} fontSize={11} fill={muted} textAnchor={anchor}>
                  {ui.doubt.doubtOf(1 / d < 10 ? String(Math.round(1 / d)) : f.times(1 / d))}
                </text>
              </g>
            )
          })}
          {/* The suspects: solid, below the scale. */}
          {onScale.map((s) => {
            const x = xOf(s.doubt)
            const y = axis + 70
            const anchor = x > W - 120 ? 'end' : x < 120 ? 'start' : 'middle'
            return (
              <g key={s.id}>
                <circle cx={x} cy={axis} r={8} fill={theme.palette.primary.main} stroke={theme.palette.background.paper} strokeWidth={2} />
                <line x1={x} x2={x} y1={axis + 44} y2={y - 15} stroke={ink} strokeWidth={1.5} />
                <text x={x} y={y} fontSize={15} fontWeight={700} fill={ink} textAnchor={anchor}>
                  {s.name}
                </text>
                <text x={x} y={y + 18} fontSize={15} fill={ink} textAnchor={anchor} fontFamily="KaTeX_Main, Times New Roman, serif">
                  {f.chance(s.p)}
                </text>
              </g>
            )
          })}
        </Box>
      </Box>
      {offScale.length > 0 && (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          {ui.doubt.offScale}{' '}
          {offScale.map((s, i) => (
            <Fragment key={s.id}>
              {i > 0 && ', '}
              {name(s)} ({f.chance(s.p)})
            </Fragment>
          ))}
          .
        </Typography>
      )}

      {/* Every suspect against every bar. */}
      <Typography variant="subtitle1" component="h3" sx={{ fontWeight: 700, mt: 3 }}>
        {ui.doubt.tableTitle}
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 900 }}>
        {ui.doubt.tableLead}
      </Typography>
      <Box sx={{ overflowX: 'auto', mt: 1 }}>
        <Table size="small" sx={{ width: 'auto', '& td, & th': { px: 1.25 } }}>
          <TableHead>
            <TableRow>
              <TableCell />
              {DOUBT_THRESHOLDS.map((th) => (
                <TableCell key={th.id} align="center" sx={{ lineHeight: 1.2 }}>
                  <Link href={th.url} target="_blank" rel="noreferrer" sx={{ fontWeight: 600 }}>
                    {t(th.name)}
                  </Link>
                  <Box component="span" sx={{ display: 'block', fontSize: '0.75rem', color: 'text.secondary' }}>
                    {f.chance(th.p)}
                  </Box>
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {people.map((s) => (
              <TableRow key={s.id}>
                <TableCell component="th" scope="row" sx={{ whiteSpace: 'nowrap' }}>
                  {name(s)}{' '}
                  <Box component="span" sx={{ fontFamily: 'KaTeX_Main, Times New Roman, serif', color: 'text.secondary', ml: 0.5 }}>
                    {f.chance(s.p)}
                  </Box>
                </TableCell>
                {DOUBT_THRESHOLDS.map((th) => {
                  const v = verdict(s.doubt, th.p)
                  return (
                    <TableCell
                      key={th.id}
                      align="center"
                      aria-label={ui.doubt.verdict[v]}
                      title={ui.doubt.verdict[v]}
                      sx={{ fontWeight: 700, fontSize: '1rem', color: v === 'yes' ? 'success.main' : v === 'on' ? 'text.primary' : 'text.disabled' }}
                    >
                      {v === 'yes' ? '✓' : v === 'on' ? '≈' : '✗'}
                    </TableCell>
                  )
                })}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Box>

      {/* What the standards are and where they come from: one short line each, links where they are named. */}
      <Box component="ul" sx={{ mt: 2, mb: 0, pl: 2.5, maxWidth: 1000, color: 'text.secondary', '& li': { typography: 'caption', lineHeight: 1.6 } }}>
        {ui.doubt.notes.map((n, i) => (
          <li key={i}>
            <Linked text={n} />
          </li>
        ))}
      </Box>
    </Box>
  )
}

/** Text with [label](key) links, the keys looked up in DOUBT_LINKS. */
function Linked({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\[[^\]]+\]\([a-zA-Z]+\))/).map((part, i) => {
        const m = /^\[([^\]]+)\]\(([a-zA-Z]+)\)$/.exec(part)
        return m && DOUBT_LINKS[m[2]] ? (
          <Link key={i} href={DOUBT_LINKS[m[2]]} target="_blank" rel="noreferrer">
            {m[1]}
          </Link>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        )
      })}
    </>
  )
}
