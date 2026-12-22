import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { jumpToDefinition } from '@repo/calc-view'
import {
  AppBar,
  Box,
  Button,
  Card,
  CardContent,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  Link,
  Paper,
  Stack,
  Tab,
  Tabs,
  Toolbar,
  Typography,
  useMediaQuery,
  type Theme,
} from '@mui/material'
import EvidenceList, { EvidenceCard } from './components/EvidenceList'
import FactsSection from './components/FactsSection'
import { SetValueContext } from './components/setValue'
import { EvidenceSwitchContext, ParamsEditContext, withOff } from './components/evidenceSwitch'
import { RefJumpContext, switchableOf } from './components/calcContext'
import OpenQuestions from './components/OpenQuestions'
import { LibraryDialog, sourceAnchor, SourcesPage } from './components/Library'
import { OpenRefContext, useLibraryStack } from './components/libraryContext'
import PersonTree from './components/PersonTree'
import PresetBar from './components/PresetBar'
import { useScenarios } from './useScenarios'
import ModelOverview, { SimpleModel } from './components/ModelOverview'
import LanguageToggle from './components/LanguageToggle'
import NavMenu, { type NavLink } from './components/NavMenu'
import ProfileCard from './components/ProfileCard'
import ReasonableDoubt from './components/ReasonableDoubt'
import { useI18n } from './i18n'
import { evaluate, valuesOf } from './model/bayes'
import { handoverModel as model } from './model/handover'
import { evidenceFor } from './model/about'
import { ISSUES_URL, REPO_URL } from './links'
import { TEXT_COLUMN } from './layout'
import ArticleBlocks from './components/ArticleBlocks'
import type { StartSectionId } from './startText'
import EvidenceSection from './components/EvidenceSection'
import SkipToResults from './components/SkipToResults'

/**
 * A section of the page: its title, and under it, smaller and muted, an optional subtitle. An article (the text
 * sections at the top of the page) has its title in the centred text column, in line with its text.
 */
function Section({ title, subtitle, level = 2, article, bleed, children }: { title?: string; subtitle?: string; level?: 2 | 3; article?: boolean; /** On a phone, what it holds takes the screen's whole width: the section has no margin and no padding at its sides. */ bleed?: boolean; children: ReactNode }) {
  const column = article ? TEXT_COLUMN : {}
  return (
    // The page's and the card's padding at the sides (16px each on a phone) is undone for what bleeds.
    <Card variant="outlined" sx={bleed ? { mx: { xs: -2, sm: 0 }, borderLeftWidth: { xs: 0, sm: 1 }, borderRightWidth: { xs: 0, sm: 1 }, borderRadius: { xs: 0, sm: 1 } } : undefined}>
      <CardContent>
        {title && (
          <Typography variant={`h${level}`} component={`h${level}`} sx={{ mb: subtitle ? 0.5 : 1.5, ...column }}>
            {title}
          </Typography>
        )}
        {subtitle && (
          <Typography variant="subtitle1" component="p" color="text.secondary" sx={{ mb: 1.5, ...column }}>
            {subtitle}
          </Typography>
        )}
        {bleed ? <Box sx={{ mx: { xs: -2, sm: 0 } }}>{children}</Box> : children}
      </CardContent>
    </Card>
  )
}

/** Where people can challenge the numbers and suggest improvements. */

/**
 * One tab per named suspect, nothing else. A suspect with more than one case (Andersson alone, Andersson hired) has
 * them as branches of his tab, which adds them up. The unnamed cases (an unknown assassin, other gun owners) have no
 * tab: they are "everyone else" in each tree. Shared evidence and inputs show inside each tree.
 */
const SUSPECTS = ['andersson', 'engstrom', 'pettersson']
/** The hypothesis each tab starts from. */
const hypOf = (tab: string) => `${tab}_alone`
/** Evidence with a factor of its own, and so drawn in the trees and switched on or off. */
const ALL_A = new Set(model.counted)
/** All that can be switched off: evidence, and calculations where their operator has an identity. */
const SWITCHES: ReadonlySet<string> = new Set([...model.items.map((i) => i.id), ...switchableOf(model)])

type View = 'model' | 'calculations' | 'how' | 'evidence' | 'sources'
const VIEWS: View[] = ['calculations', 'how', 'evidence', 'sources']

export default function App() {
  const { t, ui } = useI18n()
  const defaults = useMemo(() => valuesOf(model), [])
  const scenarios = useScenarios(model.presets, defaults, SWITCHES)
  const { values, off } = scenarios
  // Evidence switched off counts as ×1; which is off belongs to the scenario.
  const enabled = useMemo(() => new Set([...ALL_A].filter((id) => !off.has(id))), [off])
  // Calculations switched off where they are used (an operator with an identity): the values say so, for every view.
  const calcValues = useMemo(() => withOff(values, new Set([...off].filter((id) => switchableOf(model).has(id)))), [values, off])
  // Evidence item opened from a tree box (its math and sources).
  const [open, setOpen] = useState<string | null>(null)
  // Write-ups and sources, in a dialog on top of everything (also on top of an opened piece of evidence).
  const library = useLibraryStack()

  // The open tab lives in the URL (#andersson), so a link can point straight at one suspect.
  const [tab, setTabState] = useState(() => {
    const hash = window.location.hash.slice(1)
    return SUSPECTS.includes(hash) ? hash : SUSPECTS[0]
  })
  // The page stays where it is: the tabs are far down the page, and the same place in the next suspect's tab is what
  // the reader is comparing with.
  const setTab = (next: string) => {
    setTabState(next)
    window.history.replaceState(null, '', next === SUSPECTS[0] ? window.location.pathname + window.location.search : `#${next}`)
  }
  // From a link above the tabs (the intro, the headline): open his tab and scroll down to it.
  const tabsRef = useRef<HTMLDivElement>(null)
  const openTab = (next: string) => {
    setTab(next)
    requestAnimationFrame(() => tabsRef.current?.scrollIntoView({ behavior: 'smooth' }))
  }

  // Four pages: the suspects, the shared calculations (?view=calculations) and how the model works (?view=how),
  // linked from the top bar, and every piece of evidence (?view=evidence), linked from the start page.
  const viewFromUrl = (): View => {
    const v = new URLSearchParams(window.location.search).get('view')
    return VIEWS.find((x) => x === v) ?? 'model'
  }
  const [view, setViewState] = useState<View>(viewFromUrl)
  const setView = (next: View) => {
    if (next === viewFromUrl()) return
    const url = new URL(window.location.href)
    if (next === 'model') url.searchParams.delete('view')
    else url.searchParams.set('view', next)
    window.history.pushState(null, '', url)
    setViewState(next)
    window.scrollTo({ top: 0 })
  }
  useEffect(() => {
    const onPop = () => setViewState(viewFromUrl())
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  // A link to where something is calculated, from a formula that is not in a box of a tree (in a box, the link opens
  // the box's own input: see RefLink). On this page if it is drawn here, else on the shared calculations' page, which
  // defines them. Found nowhere, the reader is put back where they were, not left at the top of another page.
  const afterRender = (fn: () => void) => requestAnimationFrame(() => requestAnimationFrame(fn))
  const onRef = (id: string) => {
    if (jumpToDefinition(id)) return
    const [from, y] = [view, window.scrollY]
    const other: View = view === 'calculations' ? 'model' : 'calculations'
    setView(other)
    afterRender(() => {
      if (jumpToDefinition(id)) return
      setView(from)
      afterRender(() => window.scrollTo({ top: y }))
    })
  }

  // What cannot be worked out is an error in its own place: the rest of the page keeps its numbers.
  const result = evaluate(model, calcValues, enabled)
  const full = evaluate(model, calcValues, ALL_A)

  const setValue = scenarios.setValue
  const tabLabel = (id: string) => t(model.hypotheses.find((h) => h.suspect === id)!.short)
  // The person the open tab is about.
  const person = model.hypotheses.find((h) => h.id === hypOf(tab))?.suspect
  const listProps = { values, onChange: setValue, enabled }
  // The same picker in the top bar and in each Inputs box: a scenario is a set of values for the inputs.
  const scenario = <PresetBar builtIn={model.presets} custom={scenarios.custom} fits={scenarios.fits} current={scenarios.current} onSelect={scenarios.select} onDelete={scenarios.remove} values={scenarios.values} off={scenarios.off} />

  // The start page's text, section by section, each in its own section; the slots are the boxes, the demo and the
  // headline chart and table.
  const startSections = (ids?: StartSectionId[]) =>
    ui.start
      .filter((sec) => !ids || ids.includes(sec.id))
      .map((sec) => (
        <Box key={sec.id} id={`start-${sec.id}`} sx={{ mb: 3, scrollMarginTop: 16 }}>
          <Section title={sec.title} article>
            <ArticleBlocks
              blocks={sec.blocks}
              pages={{ evidence: { href: '?view=evidence', open: () => setView('evidence') } }}
              slots={{
                simple: <SimpleModel />,
                demo: <ModelOverview />,
                skip: <SkipToResults label={ui.skipToResults} target="start-results" />,
                doubt: <ReasonableDoubt model={model} result={full} off={off} onPick={(t) => (SUSPECTS.includes(t) ? openTab(t) : undefined)} />,
              }}
            />
          </Section>
        </Box>
      ))

  // The top bar's links: side by side, or in a menu where they do not fit.
  const narrow = useMediaQuery((theme: Theme) => theme.breakpoints.down('md'))
  const phone = useMediaQuery((theme: Theme) => theme.breakpoints.down('sm'))
  const links: NavLink[] = [
    { label: ui.overview.title, current: view === 'how', onClick: () => setView('how') },
    { label: ui.factsTitle, current: view === 'calculations', onClick: () => setView('calculations') },
    { label: ui.library, current: view === 'sources', onClick: () => setView('sources') },
  ]
  // From a source's dialog to the same source on the sources page.
  const showSource = (id: string) => {
    const url = new URL(window.location.href)
    url.searchParams.set('view', 'sources')
    url.hash = sourceAnchor(id)
    window.history.pushState(null, '', url)
    library.close()
    setViewState('sources')
    // A new page goes to the entry when it is drawn; on the page already, go there now.
    requestAnimationFrame(() => document.getElementById(sourceAnchor(id))?.scrollIntoView({ block: 'start', behavior: 'smooth' }))
  }

  return (
    <OpenRefContext value={library.open}>
      <EvidenceSwitchContext value={{ off, switchOff: scenarios.switchOff, open: setOpen }}>
      <ParamsEditContext value={{ inputs: model.inputs, values, onChange: setValue }}>
      {/* Wherever a parameter's value is written in a box or under a formula, it can be typed in: in the trees, the
          shared calculations and an opened piece of evidence alike. */}
      <SetValueContext value={setValue}>
      <RefJumpContext value={onRef}>
        <AppBar position="static" color="default" elevation={0} sx={{ borderBottom: 1, borderColor: 'divider' }}>
          <Toolbar sx={{ columnGap: { xs: 1, sm: 2 }, rowGap: 1, flexWrap: 'wrap', py: 1 }}>
            <Box sx={{ flex: 1 }}>
              <Link component="button" color="inherit" underline="none" onClick={() => setView('model')} sx={{ display: 'block', textAlign: 'left' }}>
                <Typography variant="h5" component="span" sx={{ display: 'block', lineHeight: 1.2 }}>
                  {ui.appName}
                </Typography>
                <Typography variant="body2" component="span" color="text.secondary" sx={{ display: 'block', lineHeight: 1.3 }}>
                  {ui.appSubtitle}
                </Typography>
              </Link>
            </Box>
            {!narrow &&
              links.map((l) => (
                <Button key={l.label} size="small" variant={l.current ? 'outlined' : 'text'} onClick={l.onClick}>
                  {l.label}
                </Button>
              ))}
            {/* Not on a phone: there it is in the dialog behind the pencil on a suspect's Parameters card. */}
            {!phone && scenario}
            <LanguageToggle />
            {narrow && <NavMenu links={links} />}
          </Toolbar>
        </AppBar>

        {view === 'calculations' && (
          <Container maxWidth="xl" sx={{ py: 3 }}>
            <Button size="small" onClick={() => setView('model')} sx={{ mb: 2 }}>
              ← {ui.backToModel}
            </Button>
            {/* The counts the suspect trees build on: who and what could have been involved. */}
            <Section title={ui.factsTitle}>
              <FactsSection model={model} values={withOff(values, off)} onOpen={setOpen} />
            </Section>
          </Container>
        )}

        {view === 'sources' && (
          <Container maxWidth="md" sx={{ py: 3 }}>
            <Button size="small" onClick={() => setView('model')} sx={{ mb: 2 }}>
              ← {ui.backToModel}
            </Button>
            {/* Every source, write-up and profile source on a page of its own; a footnote or chip opens one in a dialog that links here. */}
            <Section title={ui.libraryTitle}>
              <SourcesPage model={model} />
            </Section>
          </Container>
        )}

        {view === 'evidence' && (
          <Container maxWidth="xl" sx={{ py: 3 }}>
            <Button size="small" onClick={() => setView('model')} sx={{ mb: 2 }}>
              ← {ui.backToModel}
            </Button>
            {/* Every piece of evidence the model knows of, counted or listed, each opening the piece itself. */}
            <Section title={ui.evidenceSection.title}>
              <EvidenceSection model={model} onOpen={setOpen} />
            </Section>
          </Container>
        )}

        {view === 'how' && (
          <Container maxWidth="xl" sx={{ py: 3 }}>
            <Button size="small" onClick={() => setView('model')} sx={{ mb: 2 }}>
              ← {ui.backToModel}
            </Button>
            {/* How it works: the start page's sections on the model and the evidence, the same text and boxes. */}
            {startSections(['model', 'evidence'])}
          </Container>
        )}

        {view === 'model' && (
          <>
            <Container maxWidth="xl" sx={{ pt: 3 }}>
              {/* The start page's text up to the suspects, section by section, with the boxes, the demo and the headline chart in place. */}
              {startSections()}
              {/* A heading above the tabs. */}
              {/* Same look as the section titles above. */}
              <Typography variant="h2" sx={{ mt: 3, mb: 1 }}>
                {ui.suspectsTitle}
              </Typography>
            </Container>

            {/* The tab bar scrolls away with the page: it does not stick to the top of the screen (Johannes, 17 Dec 2026). */}
            <Paper ref={tabsRef} square elevation={0} sx={{ borderBottom: 1, borderColor: 'divider' }}>
              <Container maxWidth="xl">
                <Tabs value={tab} onChange={(_, next: string) => setTab(next)} variant="scrollable" scrollButtons="auto">
                  {SUSPECTS.map((id) => (
                    <Tab key={id} value={id} label={tabLabel(id)} />
                  ))}
                </Tabs>
              </Container>
            </Paper>

            <Container maxWidth="xl" sx={{ py: 3 }}>
              {/* A gap, not margins, between the sections: a section that bleeds to the screen's edges on a phone sets its own. */}
              <Stack spacing={3} useFlexGap>
                {person && (
                  <Section>
                    <ProfileCard suspect={person} />
                  </Section>
                )}
                <Section title={ui.tree} level={3} bleed>
                  <PersonTree
                    model={model}
                    result={result}
                    full={full}
                    off={off}
                    hypId={hypOf(tab)}
                    values={calcValues}
                    onChange={setValue}
                    onOpen={setOpen}
                    scenario={scenario}
                  />
                </Section>
                {/* Every piece of evidence that bears on him, in two tabs: what the model counts (all that the tree above
                    counts, and what is counted inside its starting probability) and what it only lists. */}
                <Section title={ui.allEvidence} level={3}>
                  <EvidenceList
                    model={model}
                    full={full}
                    items={evidenceFor(model, hypOf(tab))}
                    hyps={[hypOf(tab)]}
                    {...listProps}
                  />
                </Section>
                {/* Where we would like more input: research questions, uncertain numbers, evidence not counted yet. */}
                <Section title={ui.openQuestionsTitle} level={3}>
                  <OpenQuestions model={model} values={values} onOpen={setOpen} issuesUrl={ISSUES_URL} />
                </Section>
              </Stack>
            </Container>
          </>
        )}

        <Container component="footer" maxWidth="xl" sx={{ pb: 3 }}>
          <Typography variant="body2" color="text.secondary" align="center">
            {ui.footer} ·{' '}
            <Link href={REPO_URL} target="_blank" rel="noreferrer">
              {ui.footerCode}
            </Link>
          </Typography>
        </Container>

        {open &&
          (() => {
            const item = model.items.find((i) => i.id === open)!
            return (
              <Dialog open onClose={() => setOpen(null)} maxWidth="md" fullWidth>
                <DialogContent>
                  <EvidenceCard item={item} props={{ model, full, hyps: [hypOf(tab)], ...listProps }} />
                </DialogContent>
                <DialogActions>
                  <Button onClick={() => setOpen(null)}>{ui.close}</Button>
                </DialogActions>
              </Dialog>
            )
          })()}
        {library.stack.length > 0 && <LibraryDialog stack={library.stack} onBack={library.back} onClose={library.close} model={model} onShowOnPage={showSource} />}
      </RefJumpContext>
      </SetValueContext>
      </ParamsEditContext>
      </EvidenceSwitchContext>
    </OpenRefContext>
  )
}
