import { Fragment, type ReactNode } from 'react'
import { Box, Link, Table, TableBody, TableCell, TableHead, TableRow, Typography, useMediaQuery, useTheme } from '@mui/material'
import { useI18n } from '../i18n'
import type { Result } from '../model/bayes'
import type { Model } from '../model/types'
import { DOUBT_LINKS, DOUBT_THRESHOLDS } from '../data/reasonableDoubt'
import { personResult } from '../model/personGraph'

/**
 * The scale is symmetric around 50%: to the right each step is ten times less doubt that it was him, to the left ten
 * times less chance that it was. Position = log10(chance / doubt), so every suspect fits on the same line.
 */
const W = 1000
const PAD = 24
const ROW = 30
const LABEL_GAP = 150
/** Room left of 50% for suspects far below it. */
const OUTSIDE = 110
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
  // On a narrow screen the table is turned: a row per standard, a column per suspect, so it fits without scrolling.
  const narrow = useMediaQuery(theme.breakpoints.down('md'))
  // On a phone the scale stands upright, so its labels have room.
  const phone = useMediaQuery(theme.breakpoints.down('sm'))

  // One row per named suspect; his chance sums all his cases, the doubt sums everyone else (so a tiny doubt survives rounding).
  const ids = [...new Set(model.hypotheses.flatMap((h) => (h.suspect ? [h.suspect] : [])))]
  const people = ids
    .map((id) => {
      // From the same graph his tab draws, so the chart and the tree can't disagree.
      const { p, doubt } = personResult(model, result, model.hypotheses.find((h) => h.suspect === id)!.id)
      return { id, name: t(model.hypotheses.find((h) => h.suspect === id)!.short), p, doubt }
    })
    .sort((a, b) => b.p - a.p)

  // The scale runs from 50% to at least 1 in 10,000 doubt, widened to whole steps if a suspect is surer still.
  // Anyone below 50% is drawn in a zone left of a break mark, with an arrow: far outside, not to scale.
  const hi = Math.max(4, Math.ceil(Math.max(...people.map((s) => pos(s.p, s.doubt)))))
  const start = PAD + OUTSIDE
  // A little room past the last step on the right, so its labels can be centred too.
  const xOf = (l: number) => start + (l / (hi + 0.5)) * (W - PAD - start)
  const xOfPerson = (s: { p: number; doubt: number }) => (s.p < 0.5 ? PAD + 8 : xOf(pos(s.p, s.doubt)))

  // Big ticks at 50%, then each step ten times less doubt; small ticks at 2–9 within each step.
  type Tick = { l: number; top?: string; bottom?: string; low?: boolean }
  const ticks: Tick[] = [{ l: 0, top: f.chance(0.5) }]
  for (let k = 1; k <= hi; k++) {
    const d = 10 ** -k
    ticks.push({ l: pos(1 - d, d), top: f.chance(1 - d), bottom: ui.doubt.oneIn(f.times(1 / d)), low: k % 2 === 0 })
  }
  const minor: number[] = []
  for (let e = 1; e <= hi; e++)
    for (let m = 2; m <= 9; m++) {
      const v = m * 10 ** -e
      if (v < 0.5) minor.push(pos(1 - v, v))
    }

  // Suspect labels below the line, placed right to left; one that would overlap its right neighbour moves a row down,
  // so its pointer line passes left of the labels above it.
  const rowStarts: number[] = []
  const placed = people
    .map((s) => ({ ...s, x: xOfPerson(s) }))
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

  type Person = (typeof people)[number]
  type Standard = (typeof DOUBT_THRESHOLDS)[number]
  // The table's pieces, shared by the wide layout (a row per suspect) and the narrow one (a row per standard).
  const standardHead = (th: Standard) => (
    <>
      <Link href={th.url} target="_blank" rel="noreferrer" sx={{ fontWeight: 600 }}>
        {t(th.name)}
      </Link>
      <Box component="span" sx={{ display: 'block', fontSize: '0.75rem', color: 'text.secondary' }}>
        {f.chance(th.p)}
      </Box>
    </>
  )
  const personHead = (s: Person, stacked: boolean) => (
    <>
      {name(s)}{' '}
      <Box
        component="span"
        sx={{ fontFamily: 'KaTeX_Main, Times New Roman, serif', color: 'text.secondary', ...(stacked ? { display: 'block', fontSize: '0.75rem' } : { ml: 0.5 }) }}
      >
        {f.chance(s.p)}
      </Box>
    </>
  )
  const mark = (s: Person, th: Standard) => {
    const v = verdict(s.doubt, th.p)
    return (
      <TableCell
        key={`${s.id}-${th.id}`}
        align="center"
        aria-label={ui.doubt.verdict[v]}
        title={ui.doubt.verdict[v]}
        sx={{ fontWeight: 700, fontSize: '1rem', color: v === 'yes' ? 'success.main' : v === 'on' ? 'text.primary' : 'text.disabled' }}
      >
        {v === 'yes' ? '✓' : v === 'on' ? '≈' : '✗'}
      </TableCell>
    )
  }

  // On a phone the same scale stands upright: least doubt at the top, 50% at the bottom, and below it everyone under 50%.
  // Tick labels on the left; the bars and the suspects on the right, each moved down just enough not to overlap,
  // with a line back to its place on the scale.
  const upright = () => {
    const VW = 360
    const AX = 118
    const LX = AX + 44
    const SCALE = 520
    // Read from the top: suspects below 50% first, then the break, then 50% and more certainty further down.
    const below = people.filter((s) => s.p < 0.5).sort((a, b) => a.p - b.p)
    const zoneY = 30
    const y50 = zoneY + Math.max(below.length, 1) * 40 + 40
    const yOf = (l: number) => y50 + (l / (hi + 0.5)) * SCALE
    const yEnd = yOf(hi + 0.5)
    type Mark = { key: string; y: number; gap: number; draw: (ly: number) => ReactNode }
    const marks: Mark[] = [
      ...DOUBT_THRESHOLDS.map((th) => {
        const y = yOf(pos(th.p, 1 - th.p))
        return {
          key: th.id,
          y,
          gap: 28,
          draw: (ly: number) => (
            <g key={th.id}>
              <circle cx={AX} cy={y} r={3} fill={muted} />
              <polyline points={`${AX},${y} ${AX + 22},${y} ${LX - 6},${ly}`} fill="none" stroke={muted} strokeOpacity={0.7} strokeDasharray="3 3" />
              <text x={LX} y={ly + 4} fontSize={13} fill={ink}>
                <a href={th.url} target="_blank" rel="noreferrer">
                  <tspan fontWeight={700} fill={link} textDecoration="underline">
                    {t(th.name)}
                  </tspan>
                </a>
                <tspan fontFamily="KaTeX_Main, Times New Roman, serif"> {f.chance(th.p)}</tspan>
              </text>
              <text x={LX} y={ly + 17} fontSize={10} fill={muted}>
                {t(th.note)}
              </text>
            </g>
          ),
        }
      }),
      ...people
        .filter((s) => s.p >= 0.5)
        .map((s) => {
          const y = yOf(pos(s.p, s.doubt))
          return {
            key: s.id,
            y,
            gap: 40,
            draw: (ly: number) => (
              <g key={s.id}>
                <polyline points={`${AX},${y} ${AX + 22},${y} ${LX - 6},${ly}`} fill="none" stroke={ink} strokeWidth={1.5} />
                <circle cx={AX} cy={y} r={8} fill={theme.palette.primary.main} stroke={theme.palette.background.paper} strokeWidth={2} />
                <text x={LX} y={ly + 5} fontSize={15} fontWeight={700} fill={ink}>
                  {s.name}
                </text>
                <text x={LX} y={ly + 23} fontSize={15} fill={ink} fontFamily="KaTeX_Main, Times New Roman, serif">
                  {f.chance(s.p)}
                </text>
              </g>
            ),
          }
        }),
    ].sort((a, b) => a.y - b.y)
    let last = -Infinity
    let lastGap = 0
    const drawn = marks.map((m) => {
      const ly = Math.max(m.y, last + lastGap)
      last = ly
      lastGap = m.gap
      return m.draw(ly)
    })
    const VH = Math.max(last + lastGap, yEnd + 40)
    return (
      <Box component="svg" viewBox={`0 0 ${VW} ${VH}`} sx={{ width: '100%', maxWidth: 480, display: 'block', fontFamily: theme.typography.fontFamily }} role="img" aria-label={ui.doubt.title}>
        {/* Below 50%: far outside and not to scale, above the break, each with an upward arrow. */}
        <line x1={AX} x2={AX} y1={zoneY - 20} y2={y50 - 26} stroke={muted} strokeWidth={2} strokeDasharray="4 4" />
        <text x={AX - 12} y={zoneY + 4} fontSize={11} fill={muted} fontStyle="italic" textAnchor="end">
          {ui.doubt.outside}
        </text>
        <line x1={AX - 8} x2={AX + 8} y1={y50 - 17} y2={y50 - 23} stroke={ink} strokeWidth={1.5} />
        <line x1={AX - 8} x2={AX + 8} y1={y50 - 10} y2={y50 - 16} stroke={ink} strokeWidth={1.5} />
        <line x1={AX} x2={AX} y1={y50 - 8} y2={yEnd} stroke={ink} strokeWidth={2} />
        {/* What the scale counts, downwards. */}
        <text x={8} y={yEnd + 24} fontSize={11} fill={muted} fontStyle="italic">
          {'↓ ' + ui.doubt.doubtItWasNot.replace('→', '').trim()}
        </text>
        {minor
          .filter((l) => l < hi + 0.5)
          .map((l, i) => (
            <line key={i} x1={AX - 4} x2={AX} y1={yOf(l)} y2={yOf(l)} stroke={muted} />
          ))}
        {ticks.map((tk) => {
          const y = yOf(tk.l)
          return (
            <g key={tk.l}>
              <line x1={AX - 7} x2={AX} y1={y} y2={y} stroke={ink} />
              {tk.top && (
                <text x={AX - 12} y={y + 4} fontSize={12} fill={ink} textAnchor="end">
                  {tk.top}
                </text>
              )}
              {tk.bottom && (
                <text x={AX - 12} y={y + 17} fontSize={10} fill={muted} textAnchor="end">
                  {tk.bottom}
                </text>
              )}
            </g>
          )
        })}
        {drawn}
        {below.map((s, i) => {
          const y = zoneY + i * 40
          return (
            <g key={s.id}>
              <path d={`M${AX},${y - 8} L${AX - 8},${y + 6} L${AX + 8},${y + 6} Z`} fill={theme.palette.primary.main} />
              <text x={LX} y={y} fontSize={15} fontWeight={700} fill={ink}>
                {s.name}
              </text>
              <text x={LX} y={y + 18} fontSize={15} fill={ink} fontFamily="KaTeX_Main, Times New Roman, serif">
                {f.chance(s.p)}
              </text>
            </g>
          )
        })}
      </Box>
    )
  }

  return (
    <Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1, maxWidth: 900 }}>
        {ui.doubt.lead}
      </Typography>
      {phone ? upright() : <Box sx={{ overflowX: 'auto' }}>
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
          {/* Left of the break: everyone below 50%, far outside and not to scale. */}
          <line x1={PAD} x2={start - 24} y1={axis} y2={axis} stroke={muted} strokeWidth={2} strokeDasharray="4 4" />
          <line x1={start - 22} x2={start - 16} y1={axis + 8} y2={axis - 8} stroke={ink} strokeWidth={1.5} />
          <line x1={start - 15} x2={start - 9} y1={axis + 8} y2={axis - 8} stroke={ink} strokeWidth={1.5} />
          <line x1={start - 8} x2={W - PAD} y1={axis} y2={axis} stroke={ink} strokeWidth={2} />
          <text x={(PAD + start - 24) / 2} y={axis + 22} fontSize={11} fill={muted} fontStyle="italic" textAnchor="middle">
            {ui.doubt.outside}
          </text>
          {minor
            .filter((l) => l < hi + 0.5)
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
          {/* What the scale counts. */}
          <text x={W - PAD} y={axis + 66} fontSize={11} fill={muted} fontStyle="italic" textAnchor="end">
            {ui.doubt.doubtItWasNot}
          </text>
          {/* The suspects: solid, below the scale. */}
          {placed.map((s) => {
            const x = s.x
            // Those far below 50% stack under the break, just below its label; the rest sit under their pointer line.
            const y = s.p < 0.5 ? axis + 48 + s.row * 42 : axis + 100 + s.row * 42
            const anchor = x > W - 120 ? 'end' : x < 200 ? 'start' : 'middle'
            return (
              <g key={s.id}>
                {s.p < 0.5 ? (
                  <path d={`M${x - 8},${axis} L${x + 6},${axis - 8} L${x + 6},${axis + 8} Z`} fill={theme.palette.primary.main} />
                ) : (
                  <circle cx={x} cy={axis} r={8} fill={theme.palette.primary.main} stroke={theme.palette.background.paper} strokeWidth={2} />
                )}
                {s.p >= 0.5 && <line x1={x} x2={x} y1={axis + 72} y2={y - 15} stroke={ink} strokeWidth={1.5} />}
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
      </Box>}
      {/* Every suspect against every bar. */}
      <Typography variant="h4" component="h3" sx={{ mt: 3 }}>
        {ui.doubt.tableTitle}
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 900 }}>
        {ui.doubt.tableLead}
      </Typography>
      <Box sx={{ overflowX: 'auto', mt: 1 }}>
        {narrow ? (
          <Table size="small" sx={{ width: 'auto', '& td, & th': { px: 0.5 }, '& th': { fontSize: '0.8rem' } }}>
            <TableHead>
              <TableRow>
                <TableCell />
                {people.map((s) => (
                  <TableCell key={s.id} align="center" sx={{ lineHeight: 1.2 }}>
                    {personHead(s, true)}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {DOUBT_THRESHOLDS.map((th) => (
                <TableRow key={th.id}>
                  <TableCell component="th" scope="row" sx={{ lineHeight: 1.2 }}>
                    {standardHead(th)}
                  </TableCell>
                  {people.map((s) => mark(s, th))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <Table size="small" sx={{ width: 'auto', '& td, & th': { px: 1.25 } }}>
            <TableHead>
              <TableRow>
                <TableCell />
                {DOUBT_THRESHOLDS.map((th) => (
                  <TableCell key={th.id} align="center" sx={{ lineHeight: 1.2 }}>
                    {standardHead(th)}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {/* Every suspect, most likely first: if no one is above 50%, a column of ✗ shows that no one clears any bar. */}
              {people.map((s) => (
                <TableRow key={s.id}>
                  <TableCell component="th" scope="row" sx={{ whiteSpace: 'nowrap' }}>
                    {personHead(s, false)}
                  </TableCell>
                  {DOUBT_THRESHOLDS.map((th) => mark(s, th))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Box>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 1, maxWidth: 900 }}>
        {ui.doubt.onlyOne}
      </Typography>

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
