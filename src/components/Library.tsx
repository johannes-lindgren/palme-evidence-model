import { Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Link, Stack, Typography } from '@mui/material'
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

/** Every write-up and source, newest write-ups first. */
function Index() {
  const { t, ui } = useI18n()
  const open = useOpenRef()
  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1 }}>
          {ui.writeUps}
        </Typography>
        <Stack spacing={1.5}>
          {[...WRITEUPS]
            .sort((a, b) => b.date.localeCompare(a.date))
            .map((w) => (
              <Box key={w.id}>
                <Link component="button" variant="body1" onClick={() => open(w.id)} sx={{ textAlign: 'left' }}>
                  {t(w.title)}
                </Link>
                <Typography variant="body2" color="text.secondary">
                  {t(w.summary)}
                </Typography>
              </Box>
            ))}
        </Stack>
      </Box>
      <Box>
        <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1 }}>
          {ui.sources}
        </Typography>
        <Stack spacing={1}>
          {SOURCES.map((s) => (
            <Box key={s.id}>
              <Link component="button" variant="body2" onClick={() => open(s.id)} sx={{ textAlign: 'left' }}>
                {s.title}
              </Link>
              <Typography variant="caption" color="text.secondary" component="div">
                {[ui.sourceKind[s.kind], s.author, s.date].filter(Boolean).join(' · ')}
              </Typography>
            </Box>
          ))}
        </Stack>
      </Box>
    </Stack>
  )
}

/**
 * The library dialog. `stack` is the path of opened entries ("all" is the index); Back goes one up.
 */
export function LibraryDialog({ stack, onBack, onClose, model }: { stack: string[]; onBack: () => void; onClose: () => void; model: Model }) {
  const { t, ui } = useI18n()
  const id = stack[stack.length - 1]
  const e = id === 'all' ? undefined : entry(id)
  const title = id === 'all' ? ui.libraryTitle : e ? (isWriteUp(e) ? t(e.title) : e.title) : id
  // The list of attacks is a wide table: it gets a wider dialog.
  return (
    <Dialog open onClose={onClose} maxWidth={e?.id === CASES_ID ? 'lg' : 'md'} fullWidth scroll="paper">
      <DialogTitle sx={{ pb: 1 }}>
        {e && (
          <Typography variant="overline" color="text.secondary" component="div" sx={{ lineHeight: 1.5 }}>
            {isWriteUp(e) ? ui.writeUp : ui.source}
          </Typography>
        )}
        {title}
      </DialogTitle>
      <DialogContent dividers>
        {id === 'all' && <Index />}
        {e && (isWriteUp(e) ? <WriteUpView w={e} /> : <SourceView key={id} s={e} view={id.split('#')[1]} />)}
        {e && <UsedBy id={baseId(e.id)} model={model} />}
      </DialogContent>
      <DialogActions>
        {stack.length > 1 && <Button onClick={onBack}>{ui.back}</Button>}
        <Button onClick={onClose}>{ui.close}</Button>
      </DialogActions>
    </Dialog>
  )
}
