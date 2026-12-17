import { Box, Link, Stack, Typography } from '@mui/material'
import { useI18n } from '../i18n'
import { isCounted, type EvidenceItem, type Model } from '../model/types'
import { whomOf } from './OpenQuestions'

/** One group of evidence: each piece a link that opens it (what it is, how its number is worked out, its sources), and whom it is about. */
function Group({ model, title, note, items, onOpen }: { model: Model; title: string; note: string; items: EvidenceItem[]; onOpen: (id: string) => void }) {
  const { t, ui } = useI18n()
  if (items.length === 0) return null
  return (
    <Box>
      <Typography variant="body2" sx={{ fontWeight: 700 }}>
        {title}
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 0.75 }}>
        {note}
      </Typography>
      <Box component="ul" sx={{ m: 0, pl: 3, '& li': { typography: 'body2', mb: 0.25 } }}>
        {items.map((i) => (
          <li key={i.id}>
            <Link component="button" type="button" variant="body2" onClick={() => onOpen(i.id)} sx={{ verticalAlign: 'baseline', textAlign: 'left' }}>
              {t(i.title)}
            </Link>
            <Box component="span" sx={{ color: 'text.secondary' }}>
              {' · '}
              {whomOf(model, i, t, ui.evidenceSection.everyone)}
            </Box>
          </li>
        ))}
      </Box>
    </Box>
  )
}

/**
 * The evidence: every piece the model knows of, counted or only listed, each opening the piece itself. Which of the
 * two a piece is comes from the model's calculations (isCounted), not from a list kept here.
 */
export default function EvidenceSection({ model, onOpen }: { model: Model; onOpen: (id: string) => void }) {
  const { ui } = useI18n()
  const e = ui.evidenceSection
  return (
    <Stack spacing={2} sx={{ maxWidth: 900 }}>
      <Typography variant="body2">{e.intro}</Typography>
      <Group model={model} title={e.counted} note={e.countedNote} items={model.items.filter(isCounted)} onOpen={onOpen} />
      <Group model={model} title={e.notCounted} note={e.notCountedNote} items={model.items.filter((i) => !isCounted(i))} onOpen={onOpen} />
    </Stack>
  )
}
