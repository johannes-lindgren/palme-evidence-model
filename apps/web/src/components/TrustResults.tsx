import { Stack, Typography } from '@mui/material'
import { useI18n } from '../i18n'
import { TEXT_COLUMN } from '../layout'

/** Can I trust the results? What a probability from the model is worth, in its own section after how it is worked out. */
export default function TrustResults() {
  const { ui } = useI18n()
  return (
    <Stack spacing={1.5} sx={TEXT_COLUMN}>
      {ui.trust.text.map((p, i) => (
        <Typography key={i} variant="body2">
          {/* _word_ is written in italics, for stress. */}
          {p.split(/_([^_]+)_/).map((part, n) => (n % 2 ? <em key={n}>{part}</em> : part))}
        </Typography>
      ))}
    </Stack>
  )
}
