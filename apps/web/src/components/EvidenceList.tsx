import { entry, INPUT_REFS, ITEM_REFS } from '../library'
import { RefLinks } from './Library'
import ItemCalcView from './ItemCalcView'
import { useState, type ReactNode } from 'react'
import { andThen, divide, type Result as Value } from '@repo/calc'
import { Box, Button, Collapse, FormControlLabel, Paper, Stack, SvgIcon, Switch, Tab, Table, TableBody, TableCell, TableHead, TableRow, Tabs, Typography } from '@mui/material'
import { tx, useI18n, type Text } from '../i18n'
import type { ItemResult, Result } from '../model/bayes'
import { handoverModel } from '../model/handover'
import { PRIOR } from '../model/evidenceUse'
import { isCounted, type EvidenceItem, type Model, type Values } from '../model/types'
import { explain, inputsFor, who } from './explain'
import { InfoField, ParamRow } from './ParamField'
import AgeChart from './AgeChart'

interface Props {
  model: Model
  /** Result with every counted item on, so items switched off still show their numbers. */
  full: Result
  values: Values
  onChange: (id: string, x: number) => void
  enabled: Set<string>
  onToggle: (id: string) => void
  items: EvidenceItem[]
  /** The people this evidence is explained for. */
  hyps: string[]
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={{ xs: 0, sm: 1.5 }}>
      <Typography variant="body2" color="text.secondary" sx={{ width: { sm: 110 }, flexShrink: 0 }}>
        {label}
      </Typography>
      <Box sx={{ flex: 1, minWidth: 0 }}>{children}</Box>
    </Stack>
  )
}

/** The case every factor compares with, in words ("someone with an illegal .357"). */
const refName = (model: Model, t: (x: Text) => string) => {
  const ref = model.hypotheses.find((h) => h.id === model.reference)
  return ref ? t(ref.name).toLowerCase() : t(tx('someone else', 'någon annan'))
}

/** How strongly an item moves any of these people's chances. */
const strength = (r: ItemResult | undefined, hyps: string[]) =>
  r
    ? Math.max(
        0,
        ...hyps.map((h) => {
          const [factor, likelihood] = [r.lr[h], r.likelihood[h]]
          if (likelihood.ok && likelihood.value === 0) return Infinity
          return factor.ok && factor.value > 0 ? Math.abs(Math.log(factor.value)) : 0
        }),
      )
    : -1

function MathTable({ model, r, hyps }: { model: Model; r: ItemResult; hyps: string[] }) {
  const { t, ui, f } = useI18n()
  const written = (x: Value, how: (x: number) => string) => (x.ok ? how(x.value) : ui.passedOn[x.error.kind])
  // If it was the reference case: his own likelihood over his factor.
  const reference = (h: string) => andThen(r.likelihood[h], (l) => andThen(r.lr[h], (x) => divide(l, x)))
  return (
    <Table size="small" sx={{ '& td, & th': { px: 1, py: 0.5 }, width: 'auto' }}>
      <TableHead>
        <TableRow>
          {hyps.length > 1 && <TableCell>{ui.who}</TableCell>}
          <TableCell align="right">{ui.pGuilty}</TableCell>
          <TableCell align="right">{ui.pNotGuilty(refName(model, t))}</TableCell>
          <TableCell align="right">{ui.factorHead}</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {hyps.map((h) => (
          <TableRow key={h}>
            {hyps.length > 1 && <TableCell>{t(model.hypotheses.find((x) => x.id === h)!.short)}</TableCell>}
            <TableCell align="right">{written(r.likelihood[h], f.frac)}</TableCell>
            <TableCell align="right">{written(reference(h), f.frac)}</TableCell>
            <TableCell align="right">{written(r.lr[h], f.factor)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

export type CardProps = Omit<Props, 'items'>

/**
 * One piece of evidence: what it is, how it moves each person's chance, its numbers, and the math behind a fold.
 * inList: one of many in a list under the suspect's tree. There it is short, so the list can be read through: the
 * tree already draws its full working, and its numbers open with the math.
 */
export function EvidenceCard({ item, props, inList }: { item: EvidenceItem; props: CardProps; inList?: boolean }) {
  const { t, ui, f } = useI18n()
  const [mathOpen, setMathOpen] = useState(false)
  const { model, full, values, onChange, enabled, onToggle, hyps } = props
  const r = full.items.find((x) => x.id === item.id)
  const counts = !!item.counted
  const on = counts ? enabled.has(item.id) : true
  // Where the calculations count it, when it is no factor of its own: read off the model, like whether it counts at all.
  const countedIn = (item.countedIn ?? []).map((id) => (id === PRIOR ? ui.thePrior : t(model.items.find((x) => x.id === id)?.title ?? id)))
  // Opened for one person: only the inputs that concern them.
  const own = hyps.length === 1 ? inputsFor(model, item, values, hyps[0]) : item.inputs
  const params = model.inputs.filter((i) => own.includes(i.id))
  const overlaps = item.overlaps.map((id) => t((model.items.find((x) => x.id === id) ?? handoverModel.items.find((x) => x.id === id))?.title ?? id))
  // Write-ups and sources for the evidence and for each of its numbers.
  const refs = [...(ITEM_REFS[item.id] ?? []), ...params.flatMap((i) => INPUT_REFS[i.id] ?? [])]
  const hasMath = !!r || !!t(item.formula) || !!t(item.comment) || overlaps.length > 0 || item.sources.length > 0 || params.length > 0

  // What the witnesses said about his age, drawn: part of the age evidence.
  const chart = item.id === 'age' && <AgeChart model={model} values={values} />
  // Its numbers, to change here, each with what is known about it.
  const numbers = params.length > 0 && (
    <Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 0.75 }}>
        {ui.numbersYouCanChange}
      </Typography>
      <Stack spacing={0.75}>
        {params.map((i) => (
          <ParamRow key={i.id} input={i} value={values[i.id]} onChange={(x) => onChange(i.id, x)} values={values} onSet={onChange} />
        ))}
      </Stack>
      <Stack spacing={2} sx={{ mt: 2.5 }}>
        {params.map((i) => (
          <InfoField key={i.id} input={i} />
        ))}
      </Stack>
    </Box>
  )

  return (
    <Paper variant="outlined" sx={{ p: 2 }} data-evidence={item.id}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'flex-start' }}>
        <Typography sx={{ fontWeight: 600, flex: 1, pt: counts ? 0.75 : 0 }}>{t(item.title)}</Typography>
        {counts && <FormControlLabel labelPlacement="start" control={<Switch size="small" checked={on} onChange={() => onToggle(item.id)} />} label={ui.include} />}
      </Stack>
      <Stack spacing={1.5} sx={{ mt: 0.5, opacity: on ? 1 : 0.55 }}>
        <Typography variant="body2">{t(item.description)}</Typography>
        {!inList && chart}
        <RefLinks ids={refs.filter((id) => entry(id)?.kind === 'writeup')} label={ui.readMore} />

        {r && counts && (
          <Stack spacing={0.75} sx={{ bgcolor: 'action.hover', borderRadius: 1, px: 1.5, py: 1 }}>
            {hyps.map((h) => (
              <Typography key={h} variant="body2">
                {explain(
                  r,
                  h,
                  who(
                    model.hypotheses.find((x) => x.id === h)!,
                    t,
                  ),
                  ui,
                  f,
                  refName(model, t),
                ).join(' ')}
              </Typography>
            ))}
          </Stack>
        )}
        {/* The full working, for one person: in the suspect's tree only the pieces and their values show. */}
        {counts && hyps.length === 1 && !inList && <ItemCalcView model={model} values={values} item={item} hypId={hyps[0]} />}
        {countedIn.length > 0 && <Typography variant="body2">{ui.countedIn(countedIn.join(', '))}</Typography>}
        {!isCounted(item) && <Typography variant="body2">{ui.notCountedNote}</Typography>}

        {!inList && numbers}

        {hasMath && (
          <Box>
            <Button
              size="small"
              variant="outlined"
              onClick={() => setMathOpen((o) => !o)}
              // A magnifying glass: it opens how the evidence was worked out, and where it comes from.
              startIcon={
                <SvgIcon fontSize="small">
                  <path d="M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14" />
                </SvgIcon>
              }
              sx={{ textTransform: 'none' }}
            >
              {mathOpen ? ui.hideMath : inList && params.length > 0 ? ui.numbersMathAndSources : ui.mathAndSources}
            </Button>
            <Collapse in={mathOpen} unmountOnExit>
              <Stack spacing={1} sx={{ mt: 0.5 }}>
                {/* In a list the card is short: its chart and its numbers open with the math. */}
                {inList && chart}
                {inList && numbers}
                {r && <MathTable model={model} r={r} hyps={hyps} />}
                {t(item.formula) && (
                  <Field label={ui.formula}>
                    <Typography variant="body2">{t(item.formula)}</Typography>
                  </Field>
                )}
                {t(item.comment) && (
                  <Field label={ui.comment}>
                    <Typography variant="body2">{t(item.comment)}</Typography>
                  </Field>
                )}
                {overlaps.length > 0 && (
                  <Field label={ui.overlaps}>
                    <Typography variant="body2">{overlaps.join('; ')}</Typography>
                  </Field>
                )}
                {refs.some((id) => entry(id) && entry(id)!.kind !== 'writeup') && (
                  <Field label={ui.library}>
                    <RefLinks ids={refs.filter((id) => entry(id)?.kind !== 'writeup')} />
                  </Field>
                )}
                {item.sources.length > 0 && (
                  <Field label={ui.sources}>
                    <Typography variant="body2">{item.sources.join('; ')}</Typography>
                  </Field>
                )}
                {params.length > 0 && (
                  <Field label={ui.numberSources}>
                    <Stack spacing={0.25}>
                      {params.map((i) => (
                        <Typography key={i.id} variant="body2">
                          <b>{t(i.label)}</b> ({ui.status[i.status]}): {t(i.source) || '–'}
                        </Typography>
                      ))}
                    </Stack>
                  </Field>
                )}
              </Stack>
            </Collapse>
          </Box>
        )}
      </Stack>
    </Paper>
  )
}

/**
 * Evidence the model counts, strongest first, then evidence not counted yet. Which tab a piece is in comes from the
 * model's calculations (isCounted): the two tabs cannot disagree with the tree above them.
 */
export default function EvidenceList(props: Props) {
  const { ui } = useI18n()
  const { full, items, hyps } = props
  const strengthOf = (i: EvidenceItem) =>
    strength(
      full.items.find((x) => x.id === i.id),
      hyps,
    )
  const groups = [
    { title: ui.counted, list: items.filter(isCounted).sort((a, b) => strengthOf(b) - strengthOf(a)) },
    { title: ui.notCounted, list: items.filter((i) => !isCounted(i)) },
  ]

  // Counted first, chosen at the start; each tab says how many it holds.
  const shown = groups.filter((g) => g.list.length > 0)
  const [tab, setTab] = useState(0)
  const current = shown[Math.min(tab, shown.length - 1)]
  if (!current) return null

  return (
    <Stack spacing={1.5}>
      <Tabs value={Math.min(tab, shown.length - 1)} onChange={(_, x: number) => setTab(x)} sx={{ borderBottom: 1, borderColor: 'divider' }}>
        {shown.map(({ title, list }) => (
          <Tab key={title} label={`${title} (${list.length})`} sx={{ textTransform: 'none' }} />
        ))}
      </Tabs>
      {current.list.map((item) => (
        <EvidenceCard key={item.id} item={item} props={props} inList />
      ))}
    </Stack>
  )
}