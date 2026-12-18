import { useEffect } from 'react'
import { Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Link, Paper, Stack, Typography } from '@mui/material'
import { SUSPECT_NAME } from '../data/texts'
import { PROFILE_SOURCES, type Source as ProfileSource } from '../model/profiles'
import { useI18n } from '../i18n'
import { baseId, citedBy, entry, SOURCES, WRITEUPS, type Entry, type Source, type WriteUp } from '../library'
import { CASES_ID } from '../library/cases'
import CasesTable from './CasesTable'
import type { Model } from '../model/types'
import { useOpenRef } from './libraryContext'
import Markdown from './Markdown'

const isWriteUp = (e: Entry): e is WriteUp => e.kind === 'writeup'

/** A short name for an entry: the write-up's title, or the source's title up to its first comma. */
function useName() {
  const { t } = useI18n()
  return (e: Entry) => (isWriteUp(e) ? t(e.title) : e.title.split(',')[0])
}

/** Small links to library entries; each opens the entry in the library dialog. */
export function RefLinks({ ids, label }: { ids: string[]; label?: string }) {
  const { ui } = useI18n()
  const open = useOpenRef()
  const name = useName()
  // Keep the id as given: it may name a view of the entry ("assassination-cases#like-palme").
  const entries = [...new Set(ids)].flatMap((id) => {
    const e = entry(id)
    return e ? [{ ...e, ref: id }] : []
  })
  if (entries.length === 0) return null
  return (
    <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 0.75, alignItems: 'center' }}>
      {label && (
        <Typography variant="caption" color="text.secondary">
          {label}
        </Typography>
      )}
      {entries.map((e) => (
        <Chip
          key={e.ref}
          size="small"
          variant={isWriteUp(e) ? 'filled' : 'outlined'}
          label={`${isWriteUp(e) ? ui.writeUp : ui.source}: ${name(e)}`}
          onClick={() => open(e.ref)}
          sx={{ maxWidth: '100%' }}
        />
      ))}
    </Stack>
  )
}

function UsedBy({ id, model }: { id: string; model: Model }) {
  const { t, ui } = useI18n()
  const open = useOpenRef()
  const c = citedBy(id)
  const trees = (model.facts ?? []).flatMap((s) => s.trees)
  const names = [
    ...c.trees.map((x) => t(trees.find((tr) => tr.id === x)?.title ?? x)),
    ...c.items.map((x) => t(model.items.find((i) => i.id === x)?.title ?? x)),
    ...c.inputs.map((x) => t(model.inputs.find((i) => i.id === x)?.label ?? x)),
  ]
  return (
    <Stack spacing={1} sx={{ mt: 2 }}>
      {c.writeups.length > 0 && (
        <Box>
          <Typography variant="subtitle2">{ui.citedIn}</Typography>
          {c.writeups.map((w) => (
            <Link key={w} component="button" variant="body2" onClick={() => open(w)} sx={{ display: 'block', textAlign: 'left' }}>
              {t((entry(w) as WriteUp).title)}
            </Link>
          ))}
        </Box>
      )}
      {names.length > 0 && (
        <Box>
          <Typography variant="subtitle2">{ui.usedBy}</Typography>
          <Typography variant="body2">{names.join(' · ')}</Typography>
        </Box>
      )}
    </Stack>
  )
}

function SourceView({ s, view }: { s: Source; view?: string }) {
  const { t, ui } = useI18n()
  return (
    <Stack spacing={1}>
      <Typography variant="body2" color="text.secondary">
        {[ui.sourceKind[s.kind], s.author, s.date].filter(Boolean).join(' · ')}
      </Typography>
      {s.note && <Typography variant="body2">{t(s.note)}</Typography>}
      {s.url && (
        <Link href={s.url} target="_blank" rel="noreferrer" variant="body2">
          {ui.openSource}
        </Link>
      )}
      {s.id === CASES_ID && <CasesTable onlyLikePalme={view === 'like-palme'} />}
    </Stack>
  )
}

function WriteUpView({ w }: { w: WriteUp }) {
  const { t, ui } = useI18n()
  return (
    <Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        {ui.updated} {w.date}
      </Typography>
      <Markdown source={t(w.body)} />
      <Typography variant="subtitle2" sx={{ mt: 3, mb: 1 }}>
        {ui.sources}
      </Typography>
      <RefLinks ids={w.sources} />
    </Box>
  )
}

/** Where a source is on the sources page (the part of the address after #). */
export const sourceAnchor = (id: string) => `src-${baseId(id)}`

const meta = (s: Source, ui: ReturnType<typeof useI18n>['ui']) => [ui.sourceKind[s.kind], s.author, s.date].filter(Boolean).join(' · ')

/** A profile source's name: its description up to the first bracket or colon ("Police memo on a phoned-in tip, 29 August 2019"). */
const profileTitle = (title: string) => title.split(/ \(|: /)[0]

/** Whose profile cites it. */
const citedFor = (suspects: string[]) => suspects.map((x) => SUSPECT_NAME[x] ?? x).join(', ')

/** A profile source: what it is, how far it can be trusted, and a link to it. */
function ProfileSourceView({ s, suspects }: { s: ProfileSource; suspects: string[] }) {
  const { t, ui } = useI18n()
  return (
    <Stack spacing={1}>
      <Typography variant="body2" color="text.secondary">
        {[ui.profileOf(citedFor(suspects)), ui.rating(ui.ratings[s.rating])].join(' · ')}
      </Typography>
      {s.url && (
        <Link href={s.url} target="_blank" rel="noreferrer" variant="body2">
          {ui.openSource}
        </Link>
      )}
      <Typography variant="body2">{t(s.title)}</Typography>
    </Stack>
  )
}

/** One entry on the sources page, with an anchor so a footnote or the dialog can link straight to it. */
function PageEntry({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <Paper id={sourceAnchor(id)} variant="outlined" sx={{ p: 2, scrollMarginTop: 16 }}>
      <Typography variant="h6" sx={{ mb: 0.5 }}>
        {title}
      </Typography>
      {children}
    </Paper>
  )
}

/**
 * The sources page: every source in full (what it is, a link to it, what in the model uses it), the profile sources,
 * and the write-ups, which open to be read. Opened at an entry (…#src-id), it goes to that entry and marks it.
 */
export function SourcesPage({ model }: { model: Model }) {
  const { t, ui } = useI18n()
  const open = useOpenRef()
  useEffect(() => {
    const el = window.location.hash.startsWith('#src-') ? document.getElementById(window.location.hash.slice(1)) : null
    if (!el) return
    el.scrollIntoView({ block: 'start' })
    el.animate?.([{ backgroundColor: 'rgba(255, 213, 79, 0.5)' }, { backgroundColor: 'rgba(255, 213, 79, 0.5)', offset: 0.45 }, { backgroundColor: 'rgba(255, 213, 79, 0)' }], { duration: 2200, easing: 'ease-out' })
  }, [])
  return (
    <Stack spacing={4}>
      <Box>
        <Typography variant="h4" sx={{ mb: 1.5 }}>
          {ui.sources}
        </Typography>
        <Stack spacing={1.5}>
          {SOURCES.map((s) => (
            <PageEntry key={s.id} id={s.id} title={s.title}>
              <Typography variant="body2" color="text.secondary">
                {meta(s, ui)}
              </Typography>
              {s.note && <Typography variant="body2" sx={{ mt: 1 }}>{t(s.note)}</Typography>}
              {s.url && (
                <Link href={s.url} target="_blank" rel="noreferrer" variant="body2" sx={{ display: 'inline-block', mt: 1 }}>
                  {ui.openSource}
                </Link>
              )}
              {s.id === CASES_ID && (
                <Link component="button" variant="body2" onClick={() => open(s.id)} sx={{ display: 'block', mt: 1 }}>
                  {ui.readMore}
                </Link>
              )}
              <UsedBy id={s.id} model={model} />
            </PageEntry>
          ))}
        </Stack>
      </Box>
      <Box>
        <Typography variant="h4" sx={{ mb: 0.5 }}>
          {ui.profileSources}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
          {ui.profileSourcesNote}
        </Typography>
        <Stack spacing={1.5}>
          {PROFILE_SOURCES.map((p) => (
            <PageEntry key={p.id} id={p.id} title={profileTitle(t(p.source.title))}>
              <ProfileSourceView s={p.source} suspects={p.suspects} />
            </PageEntry>
          ))}
        </Stack>
      </Box>
      <Box>
        <Typography variant="h4" sx={{ mb: 1.5 }}>
          {ui.writeUps}
        </Typography>
        <Stack spacing={1.5}>
          {[...WRITEUPS]
            .sort((a, b) => b.date.localeCompare(a.date))
            .map((w) => (
              <PageEntry key={w.id} id={w.id} title={t(w.title)}>
                <Typography variant="body2" color="text.secondary">
                  {t(w.summary)}
                </Typography>
                <Link component="button" variant="body2" onClick={() => open(w.id)} sx={{ display: 'block', mt: 1 }}>
                  {ui.readWriteUp}
                </Link>
              </PageEntry>
            ))}
        </Stack>
      </Box>
    </Stack>
  )
}

/**
 * The library dialog. `stack` is the path of opened entries ("all" is the index); Back goes one up.
 */
export function LibraryDialog({
  stack,
  onBack,
  onClose,
  model,
  onShowOnPage,
}: {
  stack: string[]
  onBack: () => void
  onClose: () => void
  model: Model
  /** Goes to the entry on the sources page. */
  onShowOnPage: (id: string) => void
}) {
  const { t, ui } = useI18n()
  const id = stack[stack.length - 1]
  const e = entry(id)
  const profile = PROFILE_SOURCES.find((p) => p.id === id)
  const title = e ? (isWriteUp(e) ? t(e.title) : e.title) : profile ? profileTitle(t(profile.source.title)) : id
  // The list of attacks is a wide table: it gets a wider dialog.
  return (
    <Dialog open onClose={onClose} maxWidth={e?.id === CASES_ID ? 'lg' : 'md'} fullWidth scroll="paper">
      <DialogTitle sx={{ pb: 1 }}>
        {(e || profile) && (
          <Typography variant="overline" color="text.secondary" component="div" sx={{ lineHeight: 1.5 }}>
            {e && isWriteUp(e) ? ui.writeUp : ui.source}
          </Typography>
        )}
        {title}
      </DialogTitle>
      <DialogContent dividers>
        {e && (isWriteUp(e) ? <WriteUpView w={e} /> : <SourceView key={id} s={e} view={id.split('#')[1]} />)}
        {e && <UsedBy id={baseId(e.id)} model={model} />}
        {profile && <ProfileSourceView s={profile.source} suspects={profile.suspects} />}
      </DialogContent>
      <DialogActions>
        {/* Every source and write-up is also on the sources page. */}
        {(e || profile) && (
          <Link component="button" variant="body2" onClick={() => onShowOnPage(id)} sx={{ mr: 'auto', ml: 1 }}>
            {ui.showOnSourcesPage}
          </Link>
        )}
        {stack.length > 1 && <Button onClick={onBack}>{ui.back}</Button>}
        <Button onClick={onClose}>{ui.close}</Button>
      </DialogActions>
    </Dialog>
  )
}
