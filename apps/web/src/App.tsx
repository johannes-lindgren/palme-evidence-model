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
  ToggleButton,
  ToggleButtonGroup,
  Toolbar,
  Typography,
} from '@mui/material'
import EvidenceList, { EvidenceCard } from './components/EvidenceList'
import FactsSection from './components/FactsSection'
import { SetValueContext } from './components/setValue'
import { EvidenceSwitchContext, ParamsEditContext, withOff } from './components/evidenceSwitch'
import { RefJumpContext, switchableOf } from './components/calcContext'
import OpenQuestions from './components/OpenQuestions'
import { LibraryDialog } from './components/Library'
import { OpenRefContext, useLibraryStack } from './components/libraryContext'
import PersonTree from './components/PersonTree'
import PresetBar from './components/PresetBar'
import { useScenarios } from './useScenarios'
import ModelOverview from './components/ModelOverview'
import ProfileCard from './components/ProfileCard'
import ReasonableDoubt from './components/ReasonableDoubt'
import { LANGS, useI18n } from './i18n'
import { evaluate, valuesOf } from './model/bayes'
import { handoverModel as model } from './model/handover'
import type { EvidenceItem } from './model/types'
import { ISSUES_URL, REPO_URL } from './links'
import { TEXT_COLUMN } from './layout'
import TrustResults from './components/TrustResults'
import EvidenceSection from './components/EvidenceSection'

/**
 * A section of the page: its title, and under it, smaller and muted, an optional subtitle. An article (the text
 * sections at the top of the page) has its title in the centred text column, in line with its text.
 */
function Section({ title, subtitle, level = 2, article, children }: { title?: string; subtitle?: string; level?: 2 | 3; article?: boolean; children: ReactNode }) {
  const column = article ? TEXT_COLUMN : {}
  return (
    <Card variant="outlined">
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
        {children}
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
/** Evidence that is counted, and so drawn in the trees. */
const inTree = (i: EvidenceItem) => !!i.counted
const ALL_A = new Set(model.items.filter(inTree).map((i) => i.id))
/** All that can be switched off: evidence, and calculations where their operator has an identity. */
const SWITCHES: ReadonlySet<string> = new Set([...model.items.map((i) => i.id), ...switchableOf(model)])

type View = 'model' | 'calculations' | 'how' | 'evidence'
const VIEWS: View[] = ['calculations', 'how', 'evidence']

export default function App() {
  const { t, ui, lang, setLang } = useI18n()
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
  const setTab = (next: string) => {
    setTabState(next)
    window.history.replaceState(null, '', next === SUSPECTS[0] ? window.location.pathname + window.location.search : `#${next}`)
    window.scrollTo({ top: 0 })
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
  // A link to where something is calculated. From the model page, a shared calculation's definition is on its own
  // page (the trees only draw it again), so look there first, then on the model page.
  const afterRender = (fn: () => void) => requestAnimationFrame(() => requestAnimationFrame(fn))
  const onRef = (id: string) => {
    if (view === 'calculations' && jumpToDefinition(id)) return
    if (view !== 'calculations') {
      setView('calculations')
      afterRender(() => {
        if (jumpToDefinition(id)) return
        setView('model')
        afterRender(() => jumpToDefinition(id))
      })
    } else {
      setView('model')
      afterRender(() => jumpToDefinition(id))
    }
  }

  // What cannot be worked out is an error in its own place: the rest of the page keeps its numbers.
  const result = evaluate(model, calcValues, enabled)
  const full = evaluate(model, calcValues, ALL_A)

  const toggle = scenarios.toggle
  const setValue = scenarios.setValue
  const tabLabel = (id: string) => t(model.hypotheses.find((h) => h.suspect === id)!.short)
  // The person the open tab is about.
  const person = model.hypotheses.find((h) => h.id === hypOf(tab))?.suspect
  const listProps = { values, onChange: setValue, enabled, onToggle: toggle }
  // The same picker in the top bar and in each Inputs box: a scenario is a set of values for the inputs.
  const scenario = <PresetBar builtIn={model.presets} custom={scenarios.custom} fits={scenarios.fits} current={scenarios.current} onSelect={scenarios.select} onDelete={scenarios.remove} values={scenarios.values} off={scenarios.off} />

  return (
    <OpenRefContext value={library.open}>
      <EvidenceSwitchContext value={{ off, switchOff: scenarios.switchOff, open: setOpen }}>
      <ParamsEditContext value={{ inputs: model.inputs, values, onChange: setValue }}>
      <RefJumpContext value={onRef}>
        <AppBar position="static" color="default" elevation={0} sx={{ borderBottom: 1, borderColor: 'divider' }}>
          <Toolbar sx={{ gap: 2, flexWrap: 'wrap', py: 1 }}>
            <Typography variant="h5" component="div" sx={{ flex: 1 }}>
              <Link component="button" variant="h5" color="inherit" underline="none" onClick={() => setView('model')} sx={{ verticalAlign: 'baseline' }}>
                {ui.appTitle}
              </Link>
            </Typography>
            <Button size="small" variant={view === 'how' ? 'outlined' : 'text'} onClick={() => setView('how')}>
              {ui.overview.title}
            </Button>
            <Button size="small" variant={view === 'calculations' ? 'outlined' : 'text'} onClick={() => setView('calculations')}>
              {ui.factsTitle}
            </Button>
            <Button size="small" onClick={() => library.open('all')}>
              {ui.library}
            </Button>
            {scenario}
            <ToggleButtonGroup size="small" exclusive value={lang} onChange={(_, l) => l && setLang(l)} aria-label={ui.language}>
              {LANGS.map((l) => (
                <ToggleButton key={l} value={l} sx={{ px: 1.25 }}>
                  {l.toUpperCase()}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
          </Toolbar>
        </AppBar>

        {view === 'calculations' && (
          <Container maxWidth="xl" sx={{ py: 3 }}>
            <Button size="small" onClick={() => setView('model')} sx={{ mb: 2 }}>
              ← {ui.backToModel}
            </Button>
            {/* The counts the suspect trees build on: who and what could have been involved. */}
            <Section title={ui.factsTitle}>
              {/* Inside the trees, input values can be typed in where they are written. */}
              <SetValueContext value={setValue}>
                <FactsSection model={model} values={withOff(values, off)} onOpen={setOpen} />
              </SetValueContext>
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
            {/* How it works: one box of inputs, the model, the probability of each case. */}
            <Section title={ui.overview.title} article>
              <ModelOverview onAllEvidence={() => setView('evidence')} />
            </Section>
          </Container>
        )}

        {view === 'model' && (
          <>
            <Container maxWidth="xl" sx={{ pt: 3 }}>
              {/* What it is about, first: the murder and what the page does. Then straight to the suspects. */}
              <Box sx={{ mb: 3 }}>
                <Section title={ui.aboutTitle} article>
                  <Stack spacing={1.5} sx={TEXT_COLUMN}>
                    <Typography variant="body2">
                      {ui.about.murder} {ui.about.purpose}
                    </Typography>
                    <Typography variant="body2">{ui.about.interactive}</Typography>
                    <Typography variant="body2">{ui.aboutText}</Typography>
                    <Typography variant="body2">
                      {ui.aboutCheck}{' '}
                      <Link href={REPO_URL} target="_blank" rel="noreferrer">
                        {ui.aboutCode}
                      </Link>
                      {ui.aboutSuggest}{' '}
                      {ISSUES_URL ? (
                        <Link href={ISSUES_URL} target="_blank" rel="noreferrer">
                          {ui.aboutIssues}
                        </Link>
                      ) : (
                        ui.aboutIssues
                      )}
                      .
                    </Typography>
                  </Stack>
                </Section>
              </Box>
              {/* How the model works, before its results. */}
              <Box sx={{ mb: 3 }}>
                <Section title={ui.overview.title} article>
                  <ModelOverview onAllEvidence={() => setView('evidence')} />
                </Section>
              </Box>
              {/* What the results are worth, in a section of its own before them. */}
              <Box sx={{ mb: 3 }}>
                <Section title={ui.trust.title} article>
                  <TrustResults />
                </Section>
              </Box>
              {/* The headline: each suspect against the certainty people say "beyond reasonable doubt" means. */}
              <Box sx={{ mb: 3 }}>
                <Section title={ui.doubt.section} subtitle={ui.doubt.title} article>
                  <ReasonableDoubt model={model} result={full} off={off} onPick={(s) => (SUSPECTS.includes(s) ? openTab(s) : undefined)} />
                </Section>
              </Box>
              {/* A heading above the tabs; only the tab bar below it sticks. */}
              {/* Same look as the section titles above. */}
              <Typography variant="h2" sx={{ mt: 3, mb: 1 }}>
                {ui.suspectsTitle}
              </Typography>
            </Container>

            <Paper ref={tabsRef} square elevation={0} sx={{ position: 'sticky', top: 0, zIndex: 10, borderBottom: 1, borderColor: 'divider' }}>
              <Container maxWidth="xl">
                <Tabs value={tab} onChange={(_, next: string) => setTab(next)} variant="scrollable" scrollButtons="auto">
                  {SUSPECTS.map((id) => (
                    <Tab key={id} value={id} label={tabLabel(id)} />
                  ))}
                </Tabs>
              </Container>
            </Paper>

            <Container maxWidth="xl" sx={{ py: 3 }}>
              <Stack spacing={3}>
                {person && (
                  <Section>
                    <ProfileCard suspect={person} />
                  </Section>
                )}
                <Section title={ui.tree} level={3}>
                  <SetValueContext value={setValue}>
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
                  </SetValueContext>
                </Section>
                {/* The tree holds the counted evidence, shared and his own; this list holds the rest that concerns him. */}
                <Section title={ui.otherEvidence} level={3}>
                  <EvidenceList
                    model={model}
                    full={full}
                    items={model.items.filter((i) => !inTree(i) && (i.appliesTo === 'shared' || i.appliesTo.includes(tab) || (!!person && i.appliesTo.includes(person))))}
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
        {library.stack.length > 0 && <LibraryDialog stack={library.stack} onBack={library.back} onClose={library.close} model={model} />}
      </RefJumpContext>
      </ParamsEditContext>
      </EvidenceSwitchContext>
    </OpenRefContext>
  )
}
