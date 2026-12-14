import { Box, Link, Typography } from '@mui/material'
import { SUSPECT_NAME } from '../data/texts'
import { useI18n, type Text } from '../i18n'
import { profiles } from '../model/profiles'

/** Birth and death years from the profile, such as "1947–2004". */
function years(suspect: string, t: (x: Text | undefined) => string): string {
  const year = (v: Text | undefined) => t(v).match(/\d{4}/)?.[0]
  const p = profiles[suspect]
  const born = year(p?.born?.value)
  const died = year(p?.died?.value)
  return born && died ? ` (${born}–${died})` : ''
}

/**
 * What the page is about, before how the model works: the murder in a few facts, the named suspects and why each is
 * here, and that everyone else is counted too. A suspect's name opens his tab.
 */
export default function CaseIntro({ suspects, onPick }: { suspects: string[]; onPick: (suspect: string) => void }) {
  const { t, ui } = useI18n()
  const c = ui.caseIntro
  return (
    <Box sx={{ maxWidth: 900 }}>
      <Typography variant="body2" sx={{ mb: 1.5 }}>
        {c.text}
      </Typography>
      <Typography variant="body2" sx={{ mb: 0.5 }}>
        {c.suspectsLead}
      </Typography>
      <Box component="ul" sx={{ mt: 0, mb: 1.5, pl: 3 }}>
        {suspects.map((s) => (
          <Typography component="li" variant="body2" key={s} sx={{ mb: 0.5 }}>
            <Link component="button" variant="body2" title={c.open} onClick={() => onPick(s)} sx={{ fontWeight: 700, verticalAlign: 'baseline' }}>
              {SUSPECT_NAME[s]}
            </Link>
            {years(s, t)}: {c.suspects[s]}
          </Typography>
        ))}
      </Box>
      <Typography variant="body2">{c.others}</Typography>
    </Box>
  )
}
