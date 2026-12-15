import { useEffect, useMemo, useState } from 'react'
import { CssBaseline, ThemeProvider, createTheme, responsiveFontSizes, useMediaQuery } from '@mui/material'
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
      responsiveFontSizes(createTheme({
        palette: {
          mode: dark ? 'dark' : 'light',
          background: dark ? { default: '#121212', paper: '#191919' } : { default: '#f6f7f9', paper: '#ffffff' },
          // Near-black (near-white in dark mode): a sober, report-like look. Links stay a muted ink blue, so they still read as links.
          primary: dark ? { main: '#ececec', contrastText: '#121212' } : { main: '#1f1f1f', contrastText: '#ffffff' },
          secondary: dark ? { main: '#9fb6da' } : { main: '#2c4a78' },
          // A little darker than MUI's own red.
          error: dark ? { main: '#e53935' } : { main: '#b71c1c' },
        },
        components: {
          MuiLink: { defaultProps: { color: 'secondary' } },
          // Dialog titles use h6 by default; give them the h5 size.
          MuiDialogTitle: { styleOverrides: { root: ({ theme }) => theme.typography.h5 } },
        },
        // Headings on one scale: each level is 1.2 times the next, h6 at body size. Smaller on phones (responsiveFontSizes).
        // h2 for page sections, h3 for sections inside a suspect's tab, h4 for sub-headings.
        typography: {
          h1: { fontSize: '2.488rem', fontWeight: 600, lineHeight: 1.2 },
          h2: { fontSize: '2.074rem', fontWeight: 600, lineHeight: 1.25 },
          h3: { fontSize: '1.728rem', fontWeight: 600, lineHeight: 1.3 },
          h4: { fontSize: '1.44rem', fontWeight: 600, lineHeight: 1.35 },
          h5: { fontSize: '1.2rem', fontWeight: 600, lineHeight: 1.4 },
          h6: { fontSize: '1rem', fontWeight: 600, lineHeight: 1.5 },
        },
        shape: { borderRadius: 8 },
      })),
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
