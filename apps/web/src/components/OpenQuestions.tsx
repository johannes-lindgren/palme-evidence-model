import { Accordion, AccordionDetails, AccordionSummary, Box, Chip, Link, Stack, Typography } from '@mui/material'
import type { ReactNode } from 'react'
import { INPUT_WHO_KNOWS, OPEN_QUESTIONS } from '../data/openQuestions'
import { useI18n } from '../i18n'
import { casesOf } from '../model/about'
import { isCounted, type EvidenceItem, type Input, type Model, type Status, type Values } from '../model/types'
import type { Text } from '../i18n'
import { useOpenRef } from './libraryContext'
import { entry } from '../library'

/** Whom a piece of evidence is about, in words: the suspects (or plot cases) it names, or everyone. */
export const whomOf = (model: Model, i: EvidenceItem, t: (x: Text) => string, everyone: string) =>
  i.appliesTo === 'shared' ? everyone : casesOf(model, i).map((h, n) => (h ? t(h.short) : (i.appliesTo as string[])[n])).join(', ')

/** Statuses that mean we would like a better number, most urgent first. */
const OPEN_STATUSES: Status[] = ['needed', 'check', 'guess']

function Line({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Typography variant="body2" component="div">
      <Box component="span" sx={{ color: 'text.secondary' }}>
        {label}:{' '}
      </Box>
      {children}
    </Typography>
  )
}

/** Links that open pieces of evidence. */
function ItemLinks({ model, ids, onOpen }: { model: Model; ids: string[]; onOpen: (id: string) => void }) {
  const { t } = useI18n()
  const items = ids.map((id) => model.items.find((i) => i.id === id)).filter((i): i is EvidenceItem => !!i)
  return (
    <>
      {items.map((i, n) => (
        <span key={i.id}>
          {n > 0 && ', '}
          <Link component="button" type="button" variant="body2" onClick={() => onOpen(i.id)} sx={{ verticalAlign: 'baseline' }}>
            {t(i.short)}
          </Link>
        </span>
      ))}
    </>
  )
}

function Group({ title, count, children, defaultExpanded }: { title: string; count: number; children: ReactNode; defaultExpanded?: boolean }) {
  return (
    <Accordion disableGutters variant="outlined" defaultExpanded={defaultExpanded}>
      <AccordionSummary expandIcon={<span aria-hidden>▾</span>}>
        <Typography sx={{ fontWeight: 600 }}>
          {title} ({count})
        </Typography>
      </AccordionSummary>
      <AccordionDetails>
        <Stack spacing={2}>{children}</Stack>
      </AccordionDetails>
    </Accordion>
  )
}

/**
 * Things we would like more input on: research questions written by hand, every number that is a guess,
 * needs checking or has no source, and the evidence not counted yet. The last two come from the model,
 * so they stay current as values get sources.
 */
export default function OpenQuestions({ model, values, onOpen, issuesUrl }: { model: Model; values: Values; onOpen: (id: string) => void; issuesUrl?: string }) {
  const { t, ui, f } = useI18n()
  const openRef = useOpenRef()
  const usedIn = (id: string) => model.items.filter((i) => i.inputs.includes(id)).map((i) => i.id)
  const inputs = (status: Status) => model.inputs.filter((i) => i.status === status)
  const label = (id: string) => model.inputs.find((i) => i.id === id)?.label
  const notCounted = model.items.filter((i) => !isCounted(i))
  const aboutWhom = (i: EvidenceItem) => whomOf(model, i, t, ui.openQ.everyone)

  const valueText = (i: Input) => {
    const v = values[i.id] ?? i.value
    if (i.unit === '0/1' && (v === 0 || v === 1)) return v ? ui.yes : ui.no
    return Number.isFinite(v) ? `${f.value(v)}${i.unit ? ` ${i.unit}` : ''}` : ui.noValue
  }

  return (
    <Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        {ui.openQ.intro}{' '}
        {issuesUrl ? (
          <Link href={issuesUrl} target="_blank" rel="noreferrer">
            {ui.aboutIssues}
          </Link>
        ) : (
          ui.aboutIssues
        )}
        .
      </Typography>
      <Stack spacing={1}>
        <Group title={ui.openQ.research} count={OPEN_QUESTIONS.length} defaultExpanded>
          {OPEN_QUESTIONS.map((q) => (
            <Box key={q.id}>
              <Typography variant="subtitle2">{t(q.question)}</Typography>
              <Line label={ui.openQ.why}>{t(q.why)}</Line>
              <Line label={ui.openQ.whoKnows}>{t(q.whoKnows)}</Line>
              {q.inputs && q.inputs.length > 0 && <Line label={ui.openQ.numbers}>{q.inputs.map((id) => t(label(id) ?? id)).join('; ')}</Line>}
              {q.items && q.items.length > 0 && (
                <Line label={ui.openQ.evidence}>
                  <ItemLinks model={model} ids={q.items} onOpen={onOpen} />
                </Line>
              )}
              {q.refs && q.refs.length > 0 && (
                <Line label={ui.sources}>
                  {q.refs.map((r, n) => (
                    <span key={r}>
                      {n > 0 && ', '}
                      <Link component="button" type="button" variant="body2" onClick={() => openRef(r)} sx={{ verticalAlign: 'baseline', textAlign: 'left' }}>
                        {t(entry(r)?.title ?? r)}
                      </Link>
                    </span>
                  ))}
                </Line>
              )}
            </Box>
          ))}
        </Group>

        {OPEN_STATUSES.map((s) => {
          const list = inputs(s)
          if (list.length === 0) return null
          return (
            <Group key={s} title={ui.openQ.numbersByStatus[s]} count={list.length}>
              {list.map((i) => (
                <Box key={i.id}>
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'baseline', flexWrap: 'wrap' }}>
                    <Typography variant="subtitle2">{t(i.label)}</Typography>
                    <Chip size="small" label={valueText(i)} />
                  </Stack>
                  {i.source && <Line label={ui.openQ.whatWeHave}>{t(i.source)}</Line>}
                  {INPUT_WHO_KNOWS[i.id] && <Line label={ui.openQ.whoKnows}>{t(INPUT_WHO_KNOWS[i.id])}</Line>}
                  {usedIn(i.id).length > 0 && (
                    <Line label={ui.openQ.usedIn}>
                      <ItemLinks model={model} ids={usedIn(i.id)} onOpen={onOpen} />
                    </Line>
                  )}
                </Box>
              ))}
            </Group>
          )
        })}

        <Group title={ui.openQ.notCounted} count={notCounted.length}>
          <Typography variant="body2" color="text.secondary">
            {ui.openQ.notCountedNote}
          </Typography>
          {notCounted.map((i) => (
            <Box key={i.id}>
              <Link component="button" type="button" variant="subtitle2" onClick={() => onOpen(i.id)} sx={{ textAlign: 'left' }}>
                {t(i.title)}
              </Link>
              <Line label={ui.openQ.about}>{aboutWhom(i)}</Line>
              {t(i.comment) && <Line label={ui.comment}>{t(i.comment)}</Line>}
            </Box>
          ))}
        </Group>
      </Stack>
    </Box>
  )
}
