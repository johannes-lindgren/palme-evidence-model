import { useEffect, useMemo, useState } from 'react'
import { CssBaseline, ThemeProvider, createTheme, useMediaQuery } from '@mui/material'
import App from './App.tsx'
import { DEFAULT_LANG, I18nContext, LANGS, UI, makeI18n, type Lang } from './i18n'

const LANG_KEY = 'palme-bayes-lang'

/** Language from ?lang=en, then the last choice in this browser, then Swedish. */
function initialLang(): Lang {
  const fromUrl = new URLSearchParams(window.location.search).get('lang')
  if (LANGS.includes(fromUrl as Lang)) return fromUrl as Lang
  const saved = localStorage.getItem(LANG_KEY)
  return LANGS.includes(saved as Lang) ? (saved as Lang) : DEFAULT_LANG
}

/** MUI theme that follows the system light/dark setting, plus the language. */
export default function Root() {
  const dark = useMediaQuery('(prefers-color-scheme: dark)')
  const theme = useMemo(
    () =>
      createTheme({
        palette: {
          mode: dark ? 'dark' : 'light',
          background: dark ? { default: '#121212', paper: '#191919' } : { default: '#f6f7f9', paper: '#ffffff' },
          // Near-black (near-white in dark mode): a sober, report-like look. Links stay a muted ink blue, so they still read as links.
          primary: dark ? { main: '#ececec', contrastText: '#121212' } : { main: '#1f1f1f', contrastText: '#ffffff' },
          secondary: dark ? { main: '#9fb6da' } : { main: '#2c4a78' },
        },
        components: { MuiLink: { defaultProps: { color: 'secondary' } } },
        shape: { borderRadius: 8 },
      }),
    [dark],
  )

  const [lang, setLangState] = useState<Lang>(initialLang)
  const i18n = useMemo(
    () =>
      makeI18n(lang, (l) => {
        setLangState(l)
        localStorage.setItem(LANG_KEY, l)
        const url = new URL(window.location.href)
        url.searchParams.delete('lang')
        window.history.replaceState(null, '', url)
      }),
    [lang],
  )
  useEffect(() => {
    document.documentElement.lang = lang
    document.title = UI[lang].appTitle
  }, [lang])

  return (
    <I18nContext.Provider value={i18n}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <App />
      </ThemeProvider>
    </I18nContext.Provider>
  )
}
