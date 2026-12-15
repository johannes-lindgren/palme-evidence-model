import { Fragment, type ReactNode } from 'react'
import { Box, Link, Table, TableBody, TableCell, TableHead, TableRow, Typography, useMediaQuery, useTheme } from '@mui/material'
import type { Result as Value } from '@repo/calc'
import { useI18n } from '../i18n'
import type { Result } from '../model/bayes'
import type { Model } from '../model/types'
import { DOUBT_LINKS, DOUBT_THRESHOLDS } from '../data/reasonableDoubt'
import { personResult } from '../model/personGraph'
import { brokenScale } from './scaleBreaks'
import { TEXT_COLUMN } from '../layout'

/**
 * The scale is symmetric around 50%: to the right each step is ten times less doubt that it was him, to the left ten
 * times less chance that it was. Position = log10(chance / doubt), so every suspect fits on the same line.
 */
const W = 1000
const PAD = 24
const ROW = 30
const LABEL_GAP = 150
/** Room right of the scale for the labels of the bars nearest its end. */
const LABEL_ROOM = 180
const pos = (chance: number, doubt: number) => Math.log10(chance / doubt)

/** One suspect in the headline: his probability (all his cases) and the doubt left, or why there is none. */
export interface Person {
  id: string
  name: string
  p: Value
  doubt: Value
}
/** A suspect with a place on the scale: neither ruled out (0) nor certain (no doubt left), which are no place on it. */
interface Placed extends Person {
  chance: number
  l: number
}
const place = (s: Person): Placed[] => {
  if (!s.p.ok || !s.doubt.ok) return []
  const l = pos(s.p.value, s.doubt.value)
  return Number.isFinite(l) ? [{ ...s, chance: s.p.value, l }] : []
}

/** Whether a certainty p clears the bar t: yes, no, or on the line (doubts within about 10% of each other). */
const verdict = (doubt: number, t: number): 'yes' | 'no' | 'on' => (Math.abs(Math.log(doubt / (1 - t))) < 0.1 ? 'on' : doubt <= 1 - t ? 'yes' : 'no')

/**
 * Is it beyond reasonable doubt? Each named suspect's probability (all his cases: alone or in a plot) against the
 * certainty people have said the words mean. Courts give no number, so these are the numbers others have given.
 */
export default function ReasonableDoubt({ model, result, off, onPick }: { model: Model; result: Result; /** What is switched off, as in his tab. */ off?: ReadonlySet<string>; onPick?: (suspect: string) => void }) {
  const { t } = useI18n()
  // One row per named suspect; his chance sums all his cases, the doubt sums everyone else (so a tiny doubt survives rounding).
  const ids = [...new Set(model.hypotheses.flatMap((h) => (h.suspect ? [h.suspect] : [])))]
  const people = ids.map((id): Person => {
    const h = model.hypotheses.find((h) => h.suspect === id)!
    // From the same graph his tab draws, so the chart and the tree can't disagree.
    return { id, name: t(h.short), ...personResult(model, result, h.id, off) }
  })
  return <DoubtScale people={people} onPick={onPick} />
}

/** The chart and the table, from the suspects' probabilities. One with no place on the scale is in the table only. */
export function DoubtScale({ people: given, onPick }: { people: Person[]; onPick?: (suspect: string) => void }) {
  const { t, ui, f } = useI18n()
  const theme = useTheme()
  const ink = theme.palette.text.primary
  const muted = theme.palette.text.secondary
  const link = theme.palette.primary.main
  // On a narrow screen the table is turned: a row per standard, a column per suspect, so it fits without scrolling.
  const narrow = useMediaQuery(theme.breakpoints.down('md'))
  // On a phone the scale stands upright, so its labels have room.
  const phone = useMediaQuery(theme.breakpoints.down('sm'))

  // Most likely first; those with no value last.
  const rank = (s: Person) => (s.p.ok ? s.p.value : -1)
  const people = [...given].sort((a, b) => rank(b) - rank(a))
  const onScale = people.flatMap(place)
  const written = (s: Person) => (s.p.ok ? f.chance(s.p.value) : ui.passedOn[s.p.error.kind])

  // One continuous scale, the same length per step on both sides of 50%. Above it, from 50% to at least 1 in 10,000
  // doubt; below it, down to whole steps past the least likely suspect. Each widened if a suspect is further out.
  const ls = onScale.map((s) => s.l)
  const hi = Math.max(4, Math.ceil(Math.max(...ls)))
  const lo = Math.min(0, Math.floor(Math.min(...ls)))
  // Half a step of room at each end, so the end labels can be centred too. Long empty stretches are cut (see scaleBreaks).
  const scale = brokenScale([0, hi, ...ls, ...DOUBT_THRESHOLDS.map((th) => pos(th.p, 1 - th.p))], lo - 0.5, hi + 0.5)
  const frac = scale.at
  // The scale stops short of the right edge, so the labels of the bars near its end still fit beside them.
  const LEN = W - 2 * PAD - LABEL_ROOM
  const xOf = (l: number) => PAD + frac(l) * LEN
  const xEnd = PAD + LEN
  // Below 50% label every other step only if the steps are short.
  const crowded = LEN / scale.length < 90

  // Big ticks at 50%, then each step ten times less doubt above it, and ten times less likely below it;
  // small ticks at 2–9 within each step.
  // Above 50% the "1 in" counts the doubt left, below it the chance, so the two read differently.
  // Below 50% the wide chart labels every other step only (sparse), so the labels fit on one row.
  type Tick = { l: number; top?: string; sparse?: boolean }
  const ticks: Tick[] = [{ l: 0, top: f.chance(0.5) }]
  for (let k = 1; k <= hi; k++) {
    const d = 10 ** -k
    ticks.push({ l: pos(1 - d, d), top: f.chance(1 - d) })
  }
  for (let k = 1; k <= -lo; k++) {
    const p = 10 ** -k
    ticks.push({ l: pos(p, 1 - p), top: ui.doubt.oneIn(f.times(1 / p)), sparse: crowded && k % 2 === 0 })
  }
  // Only what lies on a kept part of the scale is drawn.
  const shownTicks = ticks.filter((tk) => scale.shown(tk.l))
  const minor: number[] = []
  for (let e = 1; e <= Math.max(hi, -lo); e++)
    for (let m = 2; m <= 9; m++) {
      const v = m * 10 ** -e
      if (v >= 0.5) continue
      if (e <= hi) minor.push(pos(1 - v, v))
      if (e <= -lo) minor.push(pos(v, 1 - v))
    }

  // Suspect labels below the line, placed right to left; one that would overlap its right neighbour moves a row down,
  // so its pointer line passes left of the labels above it.
  const rowStarts: number[] = []
  const placed = onScale
    .map((s) => ({ ...s, x: xOf(s.l) }))
    .sort((a, b) => b.x - a.x)
    .map((s) => {
      let r = rowStarts.findIndex((start) => start - s.x >= LABEL_GAP)
      if (r < 0) r = rowStarts.length
      rowStarts[r] = s.x
      return { ...s, row: r }
    })

  const axis = DOUBT_THRESHOLDS.length * ROW + 24
  const H = axis + 130 + Math.max(0, rowStarts.length - 1) * 42
  const name = (s: { id: string; name: string }) =>
    onPick ? (
      <Link component="button" onClick={() => onPick(s.id)} sx={{ fontWeight: 700, verticalAlign: 'baseline', fontSize: 'inherit' }}>
        {s.name}
      </Link>
    ) : (
      <b>{s.name}</b>
    )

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
        {written(s)}
      </Box>
    </>
  )
  const mark = (s: Person, th: Standard) => {
    const v = s.doubt.ok ? verdict(s.doubt.value, th.p) : undefined
    return (
      <TableCell
        key={`${s.id}-${th.id}`}
        align="center"
        aria-label={v && ui.doubt.verdict[v]}
        title={v && ui.doubt.verdict[v]}
        sx={{ fontWeight: 700, fontSize: '1rem', color: v === 'yes' ? 'success.main' : v === 'on' ? 'text.primary' : 'text.disabled' }}
      >
        {v === undefined ? '–' : v === 'yes' ? '✓' : v === 'on' ? '≈' : '✗'}
      </TableCell>
    )
  }

  // On a phone the same scale stands upright: least likely at the top, then 50%, then least doubt at the bottom.
  // Tick labels on the left; the bars and the suspects on the right, each moved down just enough not to overlap,
  // with a line back to its place on the scale.
  const upright = () => {
    const VW = 360
    const AX = 118
    const LX = AX + 44
    // Read from the top: least likely first, then 50%, then more certainty further down. Same scale as the wide chart.
    // Long enough per step that the bars between 79% and 99.9% fit beside their places.
    const STEP = 88
    const TOP = 34
    const yOf = (l: number) => TOP + frac(l) * scale.length * STEP
    const yEnd = TOP + scale.length * STEP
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
      ...onScale
        .map((s) => {
          const y = yOf(s.l)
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
                  {f.chance(s.chance)}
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
        {/* What the scale counts, up and down. */}
        <text x={8} y={16} fontSize={11} fill={muted} fontStyle="italic">
          {'↑ ' + ui.doubt.lessLikely.replace('←', '').trim()}
        </text>
        {scale.parts.map(([a, b]) => (
          <line key={a} x1={AX} x2={AX} y1={yOf(a)} y2={yOf(b)} stroke={ink} strokeWidth={2} />
        ))}
        {/* Where a long empty stretch is cut. */}
        {scale.breaks.map((b) => {
          const y = TOP + b * scale.length * STEP
          return (
            <g key={b} stroke={ink} strokeWidth={1.5}>
              <line x1={AX - 8} x2={AX + 8} y1={y - 1} y2={y - 7} />
              <line x1={AX - 8} x2={AX + 8} y1={y + 7} y2={y + 1} />
            </g>
          )
        })}
        <text x={8} y={yEnd + 24} fontSize={11} fill={muted} fontStyle="italic">
          {'↓ ' + ui.doubt.doubtItWasNot.replace('→', '').trim()}
        </text>
        {minor
          .filter(scale.shown)
          .map((l, i) => (
            <line key={i} x1={AX - 4} x2={AX} y1={yOf(l)} y2={yOf(l)} stroke={muted} />
          ))}
        {shownTicks.map((tk) => {
          const y = yOf(tk.l)
          return (
            <g key={tk.l}>
              <line x1={AX - 7} x2={AX} y1={y} y2={y} stroke={ink} />
              {tk.top && (
                <text x={AX - 12} y={y + 4} fontSize={12} fill={ink} textAnchor="end">
                  {tk.top}
                </text>
              )}
            </g>
          )
        })}
        {drawn}
      </Box>
    )
  }

  return (
    <Box>
      {phone ? upright() : <Box sx={{ overflowX: 'auto', '& > *': { mx: 'auto' } }}>
        <Box component="svg" viewBox={`0 0 ${W} ${H}`} sx={{ width: '100%', minWidth: 720, display: 'block', fontFamily: theme.typography.fontFamily }} role="img" aria-label={ui.doubt.title}>
          {/* The bars to clear: dashed, from their label down to the scale. */}
          {DOUBT_THRESHOLDS.map((th, i) => {
            const x = xOf(pos(th.p, 1 - th.p))
            const y = 16 + i * ROW
            const left = x > W - 250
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
          {scale.parts.map(([a, b]) => (
            <line key={a} x1={xOf(a)} x2={xOf(b)} y1={axis} y2={axis} stroke={ink} strokeWidth={2} />
          ))}
          {/* Where a long empty stretch is cut. */}
          {scale.breaks.map((b) => {
            const x = PAD + b * LEN
            return (
              <g key={b} stroke={ink} strokeWidth={1.5}>
                <line x1={x - 7} x2={x - 1} y1={axis + 8} y2={axis - 8} />
                <line x1={x + 1} x2={x + 7} y1={axis + 8} y2={axis - 8} />
              </g>
            )
          })}
          {minor
            .filter(scale.shown)
            .map((l, i) => (
              <line key={i} x1={xOf(l)} x2={xOf(l)} y1={axis} y2={axis + 4} stroke={muted} />
            ))}
          {/* Each suspect's pointer, from his dot down to his name; drawn first, so the scale's labels sit on top with a halo. */}
          {placed.map((s) => (
            <line key={s.id} x1={s.x} x2={s.x} y1={axis + 10} y2={axis + 100 + s.row * 42 - 15} stroke={ink} strokeWidth={1.5} />
          ))}
          {shownTicks.map((tk) => {
            const x = xOf(tk.l)
            const anchor = x < PAD + 40 ? 'start' : 'middle'
            return (
              <g key={tk.l}>
                <line x1={x} x2={x} y1={axis} y2={axis + 7} stroke={ink} />
                {tk.top && !tk.sparse && (
                  <text x={x} y={axis + 22} fontSize={12} fill={ink} textAnchor={anchor} stroke={theme.palette.background.paper} strokeWidth={4} paintOrder="stroke">
                    {tk.top}
                  </text>
                )}
              </g>
            )
          })}
          {/* What the scale counts, both ways: arrowheads on the scale's ends, each with its word above. */}
          <polygon points={`${PAD - 9},${axis} ${PAD + 1},${axis - 5} ${PAD + 1},${axis + 5}`} fill={ink} />
          <polygon points={`${xEnd + 9},${axis} ${xEnd - 1},${axis - 5} ${xEnd - 1},${axis + 5}`} fill={ink} />
          <text x={PAD - 9} y={axis - 12} fontSize={12} fill={ink} fontStyle="italic" stroke={theme.palette.background.paper} strokeWidth={4} paintOrder="stroke">
            {ui.doubt.lessLikely}
          </text>
          <text x={xEnd + 9} y={axis - 12} fontSize={12} fill={ink} fontStyle="italic" textAnchor="end" stroke={theme.palette.background.paper} strokeWidth={4} paintOrder="stroke">
            {ui.doubt.doubtItWasNot}
          </text>
          {/* The suspects: solid, below the scale. */}
          {placed.map((s) => {
            const x = s.x
            // Each sits under its pointer line, below the scale's labels.
            const y = axis + 100 + s.row * 42
            const anchor = x > W - 120 ? 'end' : x < 200 ? 'start' : 'middle'
            return (
              <g key={s.id}>
                <circle cx={x} cy={axis} r={8} fill={theme.palette.primary.main} stroke={theme.palette.background.paper} strokeWidth={2} />
                <text x={x} y={y} fontSize={15} fontWeight={700} fill={ink} textAnchor={anchor}>
                  {s.name}
                </text>
                <text x={x} y={y + 18} fontSize={15} fill={ink} textAnchor={anchor} fontFamily="KaTeX_Main, Times New Roman, serif">
                  {f.chance(s.chance)}
                </text>
              </g>
            )
          })}
        </Box>
      </Box>}
      {/* How to read the chart, under it. */}
      <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1, ...TEXT_COLUMN }}>
        {ui.doubt.chartCaption}
      </Typography>
      {/* Every suspect against every bar. */}
      <Typography variant="body2" sx={{ mt: 3, ...TEXT_COLUMN }}>
        {ui.doubt.tableLead}
      </Typography>
      <Box sx={{ overflowX: 'auto', mt: 1 }}>
        {narrow ? (
          <Table size="small" sx={{ width: 'auto', mx: 'auto', '& td, & th': { px: 0.5 }, '& th': { fontSize: '0.8rem' } }}>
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
          <Table size="small" sx={{ width: 'auto', mx: 'auto', '& td, & th': { px: 1.25 } }}>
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
      <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1, ...TEXT_COLUMN }}>
        {ui.doubt.tableCaption}
      </Typography>

      {/* What the standards are and where they come from: one short line each, links where they are named. */}
      <Box component="ul" sx={{ mt: 2, mb: 0, pl: 2.5, ...TEXT_COLUMN, color: 'text.secondary', '& li': { typography: 'caption', lineHeight: 1.6 } }}>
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
