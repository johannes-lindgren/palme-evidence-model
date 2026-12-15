import { Box, IconButton, Tooltip } from '@mui/material'
import { useI18n, type Lang } from '../i18n'

/** Drawn, not emoji: Windows has no flag emoji. */
const FLAGS: Record<Lang, React.ReactNode> = {
  sv: (
    <>
      <path fill="#006aa7" d="M0 0h48v30H0z" />
      <path fill="#fecc02" d="M15 0h6v30h-6zM0 12h48v6H0z" />
    </>
  ),
  en: (
    <>
      <clipPath id="flag-en-red">
        <path d="M24 15h24v15zv15H0zH0V0zV0h24z" />
      </clipPath>
      <path fill="#012169" d="M0 0h48v30H0z" />
      <path stroke="#fff" strokeWidth="6" d="m0 0 48 30m0-30L0 30" />
      <path stroke="#c8102e" strokeWidth="4" clipPath="url(#flag-en-red)" d="m0 0 48 30m0-30L0 30" />
      <path stroke="#fff" strokeWidth="10" d="M24 0v30M0 15h48" />
      <path stroke="#c8102e" strokeWidth="6" d="M24 0v30M0 15h48" />
    </>
  ),
}

/** One button that switches between the two languages. It shows the flag of the language it switches to. */
export default function LanguageToggle() {
  const { lang, setLang, ui } = useI18n()
  const other: Lang = lang === 'sv' ? 'en' : 'sv'
  return (
    <Tooltip title={ui.otherLanguage}>
      <IconButton aria-label={ui.otherLanguage} lang={other} onClick={() => setLang(other)} sx={{ mr: -1 }}>
        <Box component="svg" viewBox="0 0 48 30" aria-hidden sx={{ display: 'block', width: 24, height: 15, borderRadius: '2px' }}>
          {FLAGS[other]}
        </Box>
      </IconButton>
    </Tooltip>
  )
}
