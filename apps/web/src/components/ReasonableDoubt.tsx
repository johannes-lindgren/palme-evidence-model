import { Fragment } from 'react'
import { Box, Link, Table, TableBody, TableCell, TableHead, TableRow, Typography, useTheme } from '@mui/material'
import { useI18n } from '../i18n'
import type { Result } from '../model/bayes'
import type { Model } from '../model/types'
import { DOUBT_LINKS, DOUBT_THRESHOLDS } from '../data/reasonableDoubt'

/**
 * The scale is symmetric around 50%: to the right each step is ten times less doubt that it was him, to the left ten
 * times less chance that it was. Position = log10(chance / doubt), so every suspect fits on the same line.
 */
const W = 1000
const PAD = 24
const ROW = 30
const LABEL_GAP = 150
const pos = (chance: number, doubt: number) => Math.log10(chance / doubt)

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

  // The range: at least 1 in 10 chance to 1 in 10,000 doubt, widened to whole steps until every suspect fits.
  const at = people.map((s) => pos(s.p, s.doubt))
  const lo = Math.min(-1, Math.floor(Math.min(...at)))
  const hi = Math.max(4, Math.ceil(Math.max(...at)))
  // A little room past the last step on the right, so its labels can be centred too.
  const xOf = (l: number) => PAD + ((l - lo) / (hi + 0.5 - lo)) * (W - 2 * PAD)

  // Big ticks at 50%, 1 in 10, 1 in 100, … on both sides; small ticks at 2–9 within each step.
  type Tick = { l: number; top?: string; bottom?: string; low?: boolean }
  // Right of 50%: how sure, and below it the doubt left. Left of 50%: the chance it was him, every third step.
  const ticks: Tick[] = [{ l: 0, top: f.chance(0.5) }]
  for (let k = 1; k <= hi; k++) {
    const d = 10 ** -k
    ticks.push({ l: pos(1 - d, d), top: f.chance(1 - d), bottom: ui.doubt.oneIn(f.times(1 / d)), low: k % 2 === 0 })
  }
  for (let k = 1; k <= -lo; k++) {
    const c = 10 ** -k
    ticks.push(k % 3 === 0 ? { l: pos(c, 1 - c), top: f.chance(c) } : { l: pos(c, 1 - c) })
  }
  const minor: number[] = []
  for (let e = 1; e <= Math.max(hi, -lo); e++)
    for (let m = 2; m <= 9; m++) {
      const v = m * 10 ** -e
      if (v < 0.5) minor.push(pos(1 - v, v), pos(v, 1 - v))
    }

  // Suspect labels below the line, placed right to left; one that would overlap its right neighbour moves a row down,
  // so its pointer line passes left of the labels above it.
  const rowStarts: number[] = []
  const placed = people
    .map((s) => ({ ...s, x: xOf(pos(s.p, s.doubt)) }))
    .sort((a, b) => b.x - a.x)
    .map((s) => {
      let r = rowStarts.findIndex((start) => start - s.x >= LABEL_GAP)
      if (r < 0) r = rowStarts.length
      rowStarts[r] = s.x
      return { ...s, row: r }
    })

  const axis = DOUBT_THRESHOLDS.length * ROW + 24
  const H = axis + 130 + (rowStarts.length - 1) * 42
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
            const x = xOf(pos(th.p, 1 - th.p))
            const y = 16 + i * ROW
            const left = x > W - 300
            return (
              <g key={th.id}>
                <line x1={x} x2={x} y1={y + 6} y2={axis} stroke={muted} strokeOpacity={0.6} strokeDasharray="3 3" />
                <circle cx={x} cy={y - 4} r={3} fill={muted} />
                <text x={left ? x - 8 : x + 8} y={y} fontSize={13} fill={ink} textAnchor={left ? 'end' : 'start'}>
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
          {minor
            .filter((l) => l > lo && l < hi + 0.5)
            .map((l, i) => (
              <line key={i} x1={xOf(l)} x2={xOf(l)} y1={axis} y2={axis + 4} stroke={muted} />
            ))}
          {ticks.map((tk) => {
            const x = xOf(tk.l)
            const anchor = x < PAD + 40 ? 'start' : x > W - PAD - 40 ? 'end' : 'middle'
            return (
              <g key={tk.l}>
                <line x1={x} x2={x} y1={axis} y2={axis + 7} stroke={ink} />
                {tk.top && (
                  <text x={x} y={axis + 22} fontSize={12} fill={ink} textAnchor={anchor}>
                    {tk.top}
                  </text>
                )}
                {tk.bottom && (
                  <text x={x} y={axis + (tk.low ? 48 : 36)} fontSize={10} fill={muted} textAnchor={anchor}>
                    {tk.bottom}
                  </text>
                )}
              </g>
            )
          })}
          {/* What each side counts. */}
          <text x={PAD} y={axis + 66} fontSize={11} fill={muted} fontStyle="italic">
            {ui.doubt.chanceItWas}
          </text>
          <text x={W - PAD} y={axis + 66} fontSize={11} fill={muted} fontStyle="italic" textAnchor="end">
            {ui.doubt.doubtItWasNot}
          </text>
          {/* The suspects: solid, below the scale. */}
          {placed.map((s) => {
            const x = s.x
            const y = axis + 100 + s.row * 42
            const anchor = x > W - 120 ? 'end' : x < 200 ? 'start' : 'middle'
            return (
              <g key={s.id}>
                <circle cx={x} cy={axis} r={8} fill={theme.palette.primary.main} stroke={theme.palette.background.paper} strokeWidth={2} />
                <line x1={x} x2={x} y1={axis + 72} y2={y - 15} stroke={ink} strokeWidth={1.5} />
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
