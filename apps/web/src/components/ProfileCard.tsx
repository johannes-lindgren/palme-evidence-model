import { useState } from 'react'
import { Avatar, Box, Link, Stack, Table, TableBody, TableCell, TableRow, Typography } from '@mui/material'
import { SUSPECT_NAME } from '../data/texts'
import { useI18n } from '../i18n'
import { photos, profiles, type Fact, type Source } from '../model/profiles'

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join('')

/** Photo with credit; initials when there is no photo or it fails to load. */
function PhotoBox({ suspect }: { suspect: string }) {
  const { t } = useI18n()
  const [failed, setFailed] = useState(false)
  const photo = photos[suspect]
  const box = { width: 140, height: 160, borderRadius: 1 }
  if (!photo || failed) {
    return (
      <Avatar variant="rounded" sx={{ ...box, fontSize: 44, bgcolor: 'action.selected', color: 'text.secondary', flexShrink: 0 }}>
        {initials(SUSPECT_NAME[suspect] ?? '?')}
      </Avatar>
    )
  }
  return (
    <Box sx={{ width: 140, flexShrink: 0 }}>
      <Box component="img" src={`${import.meta.env.BASE_URL}${photo.src}`} alt={t(photo.caption)} onError={() => setFailed(true)} sx={{ ...box, objectFit: 'cover', objectPosition: photo.position ?? 'center', display: 'block' }} />
      <Typography variant="caption" color="text.secondary" component="div">
        <Link href={photo.sourceUrl} target="_blank" rel="noreferrer">
          {t(photo.credit)}
        </Link>
      </Typography>
    </Box>
  )
}

/** Suspect profile: born, died, age, height, weight, where he lived. */
export default function ProfileCard({ suspect }: { suspect: string }) {
  const { t, ui } = useI18n()
  const p = profiles[suspect]
  const rows: [string, Fact][] = p
    ? [
        [ui.profile.born, p.born],
        [ui.profile.died, p.died],
        [ui.profile.age, p.age],
        [ui.profile.height, p.height],
        [ui.profile.weight, p.weight],
        [ui.profile.home, p.home],
      ]
    : []
  // One footnote per distinct source, numbered in the order they first appear.
  const notes: Source[] = []
  for (const [, fact] of rows) for (const s of fact?.sources ?? []) if (!notes.includes(s)) notes.push(s)
  const noteNo = (s: Source) => notes.indexOf(s) + 1
  const noteId = (n: number) => `${suspect}-note-${n}`
  return (
    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={3}>
      <PhotoBox suspect={suspect} />
      <Box sx={{ flex: 1 }}>
        <Typography variant="h2" component="h3">
          {SUSPECT_NAME[suspect]}
        </Typography>
        <Table size="small" sx={{ mt: 1 }}>
          <TableBody>
            {rows.map(([label, fact]) => (
              <TableRow key={label}>
                <TableCell sx={{ color: 'text.secondary', width: 170, pl: 0 }}>{label}</TableCell>
                <TableCell>
                  {fact ? t(fact.value) : <Typography component="span" variant="body2" color="text.secondary">{ui.profile.missing}</Typography>}
                  {fact && fact.sources.length > 0 && (
                    <sup>
                      {fact.sources.map((s, i) => (
                        <span key={noteNo(s)}>
                          {i > 0 && ','}
                          <Link href={`#${noteId(noteNo(s))}`} underline="none">
                            {noteNo(s)}
                          </Link>
                        </span>
                      ))}
                    </sup>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {notes.length > 0 && (
          <Box component="ol" sx={{ mt: 1.5, mb: 0, pl: 2.5, typography: 'caption', color: 'text.secondary' }}>
            {notes.map((n, i) => (
              <li key={i} id={noteId(i + 1)}>
                {n.url ? (
                  <Link href={n.url} target="_blank" rel="noreferrer" color="inherit">
                    {t(n.title)}
                  </Link>
                ) : (
                  t(n.title)
                )}{' '}
                {ui.rating(ui.ratings[n.rating])}
              </li>
            ))}
          </Box>
        )}
      </Box>
    </Stack>
  )
}
