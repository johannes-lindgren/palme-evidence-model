import { useMemo, useRef, useState, type ReactNode } from 'react'
import {
  Alert,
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
import CaseIntro from './components/CaseIntro'
import FactsSection from './components/FactsSection'
import { SetValueContext } from './components/setValue'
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
import { evaluate, valuesOf, type Result } from './model/bayes'
import { handoverModel as model } from './model/handover'
import type { EvidenceItem } from './model/types'

function Section({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <Card variant="outlined">
      <CardContent>
        {title && (
          <Typography variant="h6" component="h2" sx={{ mb: 1.5 }}>
            {title}
          </Typography>
        )}
        {children}
      </CardContent>
    </Card>
  )
}

/** Where people can challenge the numbers and suggest improvements. */
const ISSUES_URL: string | undefined = 'https://github.com/johannes-lindgren/palme-evidence-model/issues'

/**
 * One tab per suspect, and one for the unknown assassin (a plot case). Andersson hired has no tab of its own: it is a
 * branch of his tab, which adds up his cases. Shared evidence and inputs show inside each tree.
 */
const SUSPECTS = ['andersson', 'engstrom', 'pettersson', 'assassin']
/** The hypothesis each tab shows. */
const PLOT_TABS: Record<string, string> = { assassin: 'other_plot' }
const hypOf = (tab: string) => PLOT_TABS[tab] ?? `${tab}_alone`
/** Evidence that is counted, and so drawn in the trees. */
const inTree = (i: EvidenceItem) => i.set === 'A' && !!i.breakdown
const ALL_A = new Set(model.items.filter(inTree).map((i) => i.id))

export default function App() {
  const { t, ui, lang, setLang } = useI18n()
  const defaults = useMemo(() => valuesOf(model), [])
  const scenarios = useScenarios(model.presets, defaults)
  const { values, off } = scenarios
  // Evidence switched off counts as ×1; which is off belongs to the scenario.
  const enabled = useMemo(() => new Set([...ALL_A].filter((id) => !off.has(id))), [off])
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

  let result: Result | null = null
  let full: Result | null = null
  let error: string | null = null
  try {
    result = evaluate(model, values, enabled)
    full = evaluate(model, values, ALL_A)
  } catch (e) {
    error = e instanceof Error ? e.message : String(e)
  }

  const toggle = scenarios.toggle
  const setValue = scenarios.setValue
  const tabLabel = (id: string) => t(PLOT_TABS[id] ? model.hypotheses.find((h) => h.id === PLOT_TABS[id])!.name : model.hypotheses.find((h) => h.suspect === id)!.short)
  // The person the open tab is about, if any (no one for the unknown assassin).
  const person = model.hypotheses.find((h) => h.id === hypOf(tab))?.suspect
  const listProps = { values, onChange: setValue, enabled, onToggle: toggle }
  // The same picker in the top bar and in each Inputs box: a scenario is a set of values for the inputs.
  const scenario = <PresetBar builtIn={model.presets} custom={scenarios.custom} current={scenarios.current} onSelect={scenarios.select} onDelete={scenarios.remove} />

  return (
    <OpenRefContext value={library.open}>
      <AppBar position="static" color="default" elevation={0} sx={{ borderBottom: 1, borderColor: 'divider' }}>
        <Toolbar sx={{ gap: 2, flexWrap: 'wrap', py: 1 }}>
          <Typography variant="h6" component="div" sx={{ flex: 1 }}>
            {ui.appTitle}
          </Typography>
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

      <Container maxWidth="xl" sx={{ pt: 3 }}>
        <Alert severity="info" sx={{ mb: 3 }}>
          <Typography variant="body2" sx={{ fontWeight: 700, mb: 0.5 }}>
            {ui.aboutTitle}
          </Typography>
          <Typography variant="body2">
            {ui.aboutText}{' '}
            {ISSUES_URL ? (
              <Link href={ISSUES_URL} target="_blank" rel="noreferrer">
                {ui.aboutIssues}
              </Link>
            ) : (
              ui.aboutIssues
            )}
            .
          </Typography>
        </Alert>
        {/* What it is about, first: the murder, the named suspects and why each is here. */}
        <Box sx={{ mb: 3 }}>
          <Section title={ui.caseIntro.title}>
            <CaseIntro suspects={SUSPECTS.filter((s) => !PLOT_TABS[s])} onPick={openTab} />
          </Section>
        </Box>
        {/* How it works, next: one box of inputs, the model, the probability of each case. The result and the details follow. */}
        <Box sx={{ mb: 3 }}>
          <Section title={ui.overview.title}>
            <ModelOverview model={model} result={full ?? undefined} scenario={scenario} />
          </Section>
        </Box>
        {/* The headline: each suspect against the certainty people say "beyond reasonable doubt" means. */}
        {full && (
          <Box sx={{ mb: 3 }}>
            <Section title={ui.doubt.title}>
              <ReasonableDoubt model={model} result={full} onPick={(s) => (SUSPECTS.includes(s) ? openTab(s) : undefined)} />
            </Section>
          </Box>
        )}
        {/* The counts the suspect tabs build on: who and what could have been involved. */}
        <Section title={ui.factsTitle}>
          {/* Inside the trees, input values can be typed in where they are written. */}
          <SetValueContext value={setValue}>
            <FactsSection model={model} values={values} onOpen={setOpen} />
          </SetValueContext>
        </Section>
        {/* Where we would like more input: research questions, uncertain numbers, evidence not counted yet. */}
        <Box sx={{ mt: 3 }}>
          <Section title={ui.openQuestionsTitle}>
            <OpenQuestions model={model} values={values} onOpen={setOpen} issuesUrl={ISSUES_URL} />
          </Section>
        </Box>
      </Container>

      <Paper ref={tabsRef} square elevation={0} sx={{ position: 'sticky', top: 0, zIndex: 10, borderBottom: 1, borderColor: 'divider', mt: 3 }}>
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
          {error && (
            <Alert severity="error">
              {ui.calcError}: {error}
            </Alert>
          )}

          {result && full && (
            <>
              {person && (
                <Section>
                  <ProfileCard suspect={person} />
                </Section>
              )}
              <Section title={ui.tree}>
                <SetValueContext value={setValue}>
                  <PersonTree model={model} result={result} full={full} off={off} hypId={hypOf(tab)} values={values} onChange={setValue} onSwitch={scenarios.switchOff} onOpen={setOpen} scenario={scenario} />
                </SetValueContext>
              </Section>
              {/* The tree holds the counted evidence, shared and his own; this list holds the rest that concerns him. */}
              <Section title={ui.otherEvidence}>
                <EvidenceList
                  model={model}
                  full={full}
                  items={model.items.filter(
                    // The pool and the alibi are the lone killers' starting probability, not the plot's; the plot base rate is everyone's.
                    (i) => !inTree(i) && (i.appliesTo === 'shared' || i.appliesTo.includes(tab) || (!!person && i.appliesTo.includes(person))) && !(PLOT_TABS[tab] && i.countedIn === 'prior' && i.id !== 'plot_base_rate'),
                  )}
                  hyps={[hypOf(tab)]}
                  {...listProps}
                />
              </Section>
            </>
          )}
        </Stack>
      </Container>

      {open &&
        full &&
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
    </OpenRefContext>
  )
}
