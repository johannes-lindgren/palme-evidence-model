import { useMemo, type ReactNode } from 'react'
import { Box, Stack, Typography } from '@mui/material'
import { failed, inputsUsed, map, type GraphResult, type Result as Value, type StepResult } from '@repo/calc'
import { chainNode, Connector, graphNode, Legend, named, NestRoot, NodeTree, type GraphViewContext, type ViewNode, Rolling, GraphOpChip, offStyle, useGraphFolds } from '@repo/calc-view'
import { useI18n, type Text } from '../i18n'
import type { Result } from '../model/bayes'
import { likelihoodId, priorId } from '../model/ast'
import { PRIOR } from '../model/evidenceUse'
import { doubtOf, graphInputs, inputsUsed as personInputs, personGraphResult, pieceOf, plainWords, REFERENCE, switchable, switchableBoxes, type GraphWords } from '../model/personGraph'
import { flattenTree, PRIOR_STEPS, type Hypothesis, type Model, type TreeMember, type Values } from '../model/types'
import { evidenceCard } from './EvidenceNode'
import { isRelative, who } from './explain'
import ParamsCard from './ParamsCard'
import { ITEM_ARGUMENT } from '../data/texts'
import { FoldsContext, useCalcContext } from './calcContext'
import { boxControls, evidenceControls, ParamsEditContext } from './evidenceSwitch'

/** The inputs a step reads, with those of its branches. */
const stepInputs = (s: StepResult<Text>): string[] => [...s.inputs, ...(s.branches ?? []).flatMap((b) => b.steps.flatMap(stepInputs))]

interface Props {
  model: Model
  result: Result
  /** The result with every piece of evidence counted: the tree shows the switched-off ones too, as ×1. */
  full: Result
  /** Evidence switched off. */
  off: ReadonlySet<string>
  hypId: string
  values: Values
  onChange: (id: string, x: number) => void
  /** Open a piece of evidence (its math and sources). */
  onOpen?: (itemId: string) => void
  /** The scenario picker, shown in the Inputs box: a scenario is a set of values for the inputs. */
  scenario?: ReactNode
}

/**
 * One person's path, top to bottom: the starting probability step by step, each piece of evidence,
 * the final probability. A box describes one step; the arrow under it carries the probability so far.
 * Groups are nodes too: their inside is their boxes, their value the boxes combined.
 * How each piece was worked out starts folded, so the tree first reads as its main pieces and their values.
 */
export default function PersonTree({ model, result, full, off, hypId, values, onChange, onOpen, scenario }: Props) {
  const { t, ui, f } = useI18n()
  /** A probability as written, or that there is none: the reason stands on the box where it went wrong. */
  const chance = (x: Value) => (x.ok ? f.chance(x.value) : ui.passedOn[x.error.kind])
  /** A probability in the answer: red when there is none because of an error. */
  const answer = (x: Value) => (
    <Box component="span" sx={failed(x) ? { color: 'error.main' } : undefined}>
      <Rolling>{chance(x)}</Rolling>
    </Box>
  )
  // Every card that unfolds into a calculation offers it as boxes or as one formula.
  // This suspect's exceptions to which boxes start folded, for this tree's own boxes and every card inside it.
  const startFolds = useMemo(() => model.foldsFor?.(hypId) ?? {}, [model, hypId])
  const ctx = { ...useCalcContext(model, values, onOpen), folds: startFolds }
  const shown = model.hypotheses.find((x) => x.id === hypId)!
  // A person with more than one case (Andersson alone, Andersson hired): each case is a branch, and the tab adds them up.
  const cases = shown.suspect ? model.hypotheses.filter((x) => x.suspect === shown.suspect) : [shown]
  /** One case's own cards (Andersson alone): its starting probability, and its likelihood for each piece of evidence. */
  const caseCards = (h: Hypothesis) => {
    const name = who(h, t)
    // The evidence that sets this person's probability before the evidence: the item counted in the
    // prior that shares most inputs with their prior (the pool; for Engström, being at the scene).
    const priorInputs = inputsUsed(result.trees[priorId(h.id)])
    const priorItem = model.items
      .filter((i) => i.countedIn?.includes(PRIOR))
      .map((i) => ({ i, n: i.inputs.filter((x) => priorInputs.has(x)).length }))
      .filter((x) => x.n > 0)
      .sort((a, b) => b.n - a.n)[0]?.i
    const openPrior = priorItem && onOpen && (() => onOpen(priorItem.id))

    // The layout: the model's tree, then any tree item it doesn't list.
    const treeItems = model.items.filter((i) => i.counted)
    const layout = model.treeFor?.(h.id) ?? model.tree ?? []
    const listed = new Set(flattenTree(layout))
    const top: TreeMember[] = [...(listed.has(PRIOR_STEPS) ? [] : [PRIOR_STEPS]), ...layout, ...treeItems.filter((i) => !listed.has(i.id)).map((i) => i.id)]

    // The words on every card's switch.
    const labels = { toggleLabel: ctx.toggleLabel, displayLabel: ctx.displayLabel }
    // The starting probability: the model's own calculation of it, whichever case this is, with every calculation it
    // uses above it (closed at first).
    const prior = full.trees[priorId(h.id)]
    const priorInput = (scope: string): ViewNode => chainNode(prior, ctx, `${scope}${h.id}.prior`, { onClick: openPrior }, prior.tree.symbol)

    // His likelihood for a piece of evidence: the model's own calculation of it, whichever piece and whoever he is,
    // under the evidence's name, with how it is worked out above it, closed at first. Nothing here picks which
    // likelihoods get their calculation drawn: one that is a single given number is the only kind that ends the arrow.
    // `scope`: before every key, where the same case's boxes are drawn a second time (in all cases together).
    const likelihood = (id: string, scope = ''): ViewNode | undefined => {
      const item = treeItems.find((i) => i.id === id)
      if (!item) return undefined
      const r = full.items.find((x) => x.id === item.id)
      const calc = full.trees[likelihoodId(item.id, h.id)]
      const on = !!r
      const key = `${scope}${id}:${h.id}`
      const source = chainNode(calc, ctx, `${key}.calc`, {}, calc.tree.symbol)
      const joins = source.inputs.length > 0
      // Likelihoods are probabilities, unless they are densities or ratios to a given male (some above 1).
      const relative = !!r && isRelative(r)
      const { value: _value, ...card } = evidenceCard({
        item,
        model,
        values,
        on,
        onOpen,
        title: model.likelihoodTitles?.[item.id] ?? model.treeTitles?.[item.id],
        line: h.suspect ? ITEM_ARGUMENT[item.id]?.[h.suspect] : undefined,
        // A parameter is a box above the calculation that reads it: his own likelihood's above this card, the
        // reference case's and every other case's above theirs. None is listed here on top of that.
        inputs: [],
        factor: relative && !joins && (
          <Typography variant="caption" color="text.secondary">
            {ui.relativeNote}
          </Typography>
        ),
        t,
        ui,
      })
      // The calculation's last box is this card, named by the evidence; no card around it that would only pass its value on.
      return named(
        source,
        { ...card, body: (source.card.body || card.body) && <>{source.card.body}{card.body}</> },
        {
          key,
          // Closed at first: the tree reads as its pieces of evidence and their values.
          startOpen: false,
          folds: joins,
          formula: joins && source.formula ? <Box sx={{ opacity: on ? 1 : 0.55 }}>{source.formula}</Box> : undefined,
          ...labels,
        },
      )
    }

    // The starting probability, closed at first: the count above, then why this person is one of them; its last box
    // named by the start.
    const startMember = top.find((m) => flattenTree(typeof m === 'string' ? [m] : m.members).includes(PRIOR_STEPS))
    const start = (r?: GraphResult<string>, scope = ''): ViewNode => {
      // Its group's title and text when the start is one, else "Starting probability: <name>".
      const group = startMember && typeof startMember !== 'string' ? startMember : undefined
      const text = group && (group.short ?? group.description)
      const node = priorInput(scope)
      const joins = node.inputs.length > 0
      return named(
        node,
        { title: group ? t(group.title) : ui.startOf(name), description: text && t(text), stacked: true, sx: { flex: 1, ...offStyle(r?.node.off) }, ...(r && gctx.controls?.(r)) },
        { key: `${scope}${group?.id ?? `${h.id}.start`}`, folds: joins, startOpen: false, formula: joins ? node.formula : undefined, ...labels },
      )
    }
    return { start, likelihood }
  }

  // The whole calculation as one graph: every value the tree shows is a node of it, every node names all its inputs.
  const refName = t(model.hypotheses.find((x) => x.id === REFERENCE)?.name ?? REFERENCE).toLowerCase()
  const words: GraphWords = {
    // His own cases by their case name when he has several (Andersson alone, hired); otherwise as the tab names him.
    name: (h) => (cases.length > 1 && cases.includes(h) ? t(h.name) : cases.includes(h) ? who(h, t) : t(h.name)),
    item: (id) => t(model.treeTitles?.[id] ?? model.items.find((i) => i.id === id)?.short ?? id),
    group: (m) => ({ title: t(m.title), description: (m.short ?? m.description) && t(m.short ?? m.description!) }),
    ratioNote: ui.ratioNote,
    person: (h) => t(h.short),
    startOf: ui.startOf,
    startsNote: ui.startsNote,
    evidence: ui.forkJoin,
    evidenceNote: ui.forkJoinNote(refName),
    ifHim: ui.likHim,
    ifReference: ui.likRef(refName),
    // A case's weight and all cases together are the same boxes in every tab: named the same in each.
    caseName: (h) => t(h.name),
    all: ui.allTitle,
    allNote: ui.allNote,
    normalise: ui.normalisation,
    normaliseNote: ui.normalisationNote,
    weight: ui.weightOf,
    weightNote: ui.weightNote,
    sumNote: ui.sumNote,
  }
  const graph = personGraphResult(model, full, hypId, words, off)
  // The boxes that can be switched off: where every operator the box goes into, in every tab, has an identity there.
  const switchHere = useMemo(() => switchableBoxes(model, plainWords(model)), [model])
  const personName = cases.length > 1 ? t(cases.find((x) => x.branch === 'lone')?.short ?? shown.short) : who(shown, t)

  // The app's own cards for the graph's leaves: a starting probability, his likelihood for a piece of evidence.
  const cards = new Map<string, ReturnType<typeof caseCards>>()
  const cardsOf = (h: string) => {
    if (!cards.has(h)) cards.set(h, caseCards(model.hypotheses.find((x) => x.id === h)!))
    return cards.get(h)!
  }
  const leafOf = (id: string) => id.split(':')
  const relative = (itemId: string) => {
    const r = full.items.find((x) => x.id === itemId)
    return !!r && isRelative(r)
  }
  const folds = useGraphFolds()
  const gctx: GraphViewContext<string> = {
    label: (l) => l,
    folds,
    toggleLabel: ctx.toggleLabel,
    displayLabel: ctx.displayLabel,
    formulaWhere: ctx.formulaWhere,
    refLabel: ctx.refLabel,
    format: (r) => {
      if (!r.ok) return ui.errors[r.error.kind]
      const x = r.value
      switch (r.node.unit) {
        case 'factor':
          return x === 0 ? '0' : f.likelier(x)
        case 'weight':
          // Rounded for display only ("1/320"); the graph keeps the exact number.
          return f.frac(x)
        case 'likelihood':
          return relative(leafOf(r.node.id)[1]) ? f.frac(x) : f.chance(x)
        default:
          return f.chance(x)
      }
    },
    passedOn: ctx.passedOn,
    chip: (op) => <GraphOpChip op={op} />,
    opName: (op) => ui.opNames[op],
    opTitle: (op) => ui.opTitles[op],
    // A leaf of the graph that names one of the model's calculations (the reference case's likelihood) is drawn as
    // that calculation, whichever it is: nothing here picks which ones.
    calc: (ref, key) => {
      const tr = full.trees[ref]
      return tr && chainNode(tr, ctx, key, {}, tr.tree.symbol)
    },
    // A piece of evidence: the same controls as every other box that stands for evidence, the pencil that opens it
    // (its model, inputs, maths and sources) and its switch, counted or off (x1).
    controls: (r) => {
      const itemId = pieceOf(r.node.id)
      const open = itemId && model.items.some((i) => i.id === itemId) ? itemId : undefined
      if (open) return evidenceControls(switchable(r), open)
      // Any other box: the pencil that opens the box itself, with the parameters it depends on (found by walking the
      // calculations it uses), and a switch: a group of evidence switches its pieces, any other box itself, when the
      // operator it goes into has an identity.
      const ids = graphInputs(r, full.trees)
      const pieces = switchable(r)
      const switchId = switchHere.has(r.node.id) ? r.node.id : undefined
      const box = boxControls(switchId, ids, typeof r.node.title === 'string' ? r.node.title : '', !!r.node.op)
      return pieces.length > 0 ? { leading: evidenceControls(pieces).leading, edit: box?.edit } : box
    },
    // A piece of evidence or a group of them: counted, or switched off (×1). Switched off, the switch stays in sight.
    // The same switch as every other box that stands for evidence.
    custom: (r, _into, scope) => {
      const [, a, b] = leafOf(r.node.id)
      if (r.node.view === 'start') return cardsOf(a).start(r, scope)
      if (r.node.view === 'likelihood') return cardsOf(b).likelihood(a, scope)
      return undefined
    },
  }
  // The whole tree, down to Bayes' rule: his weight over all cases' weight together.
  const root = graphNode(graph, gctx)
  const doubt = doubtOf(graph, cases.map((x) => x.id))
  // Every input his probability moves with, read off the model (see inputsUsed).
  const enabled = useMemo(() => new Set(result.items.map((i) => i.id)), [result])
  const used = useMemo(() => personInputs(model, values, enabled, hypId), [model, values, enabled, hypId])
  // His cases' split: with the same evidence, in the ratio of their starting probabilities (from the graph's start nodes).
  const mine = graph.node.op === 'ratio' ? graph.inputs[0] : undefined
  const starts = mine?.inputs[0]?.node.op === 'sum' ? mine.inputs[0] : undefined
  const split =
    starts?.ok && starts.value > 0 && graph.ok
      ? starts.inputs.map((s, n) => `${t(cases[n].name)}: ${chance(map(s, (x) => (x / starts.value) * graph.value))}`).join(' · ')
      : undefined

  return (
    // Every pencil in his tree opens these values, and changes them as an edit anywhere does.
    <ParamsEditContext value={{ inputs: model.inputs, values, onChange }}>
    <FoldsContext.Provider value={startFolds}>
    {/* On a phone the tree takes the screen's whole width. */}
    <NestRoot bleed>
      <Stack sx={{ alignItems: 'center' }}>
        {/* Its own box, apart from the cards, top left: not read as part of the tree. */}
        <Legend title={ui.legendTitle} labels={ui.legend} operators={ui.operators} sx={{ alignSelf: 'flex-start', mb: 3 }} />
        {/* One box holding every input his probability depends on, with one arrow into the tree. */}
        <ParamsCard title={ui.frame.inputs} description={ui.frame.inputsText(personName)} ids={used.map((i) => i.id)} scenario={scenario} />
        <Connector />
        <NodeTree root={root} folds={folds} />
        {/* The result on the arrow after the last operation, into the output. */}
        {/* Larger than other values: the answer. Its badge rolls the value in and flashes as every badge does (a
            Rolling of its own inside the badge only marked the text, and the badge's own could not see a change). */}
        <Box sx={{ display: 'contents', '& [data-value-badge]': { fontSize: '1.3rem' } }}>
          <Connector label={root.out} error={root.error} />
        </Box>
        <NodeTree
          root={{
            key: 'result',
            // Labelled by what it is, the end result; the answer large, how sure and his cases' split under it.
            card: {
              value: true,
              title: ui.chanceItWas(personName),
              body: (
                <Stack sx={{ alignItems: 'center' }}>
                  <Typography component="div" sx={{ fontSize: '2.4rem', fontWeight: 700, lineHeight: 1.15, fontVariantNumeric: 'tabular-nums' }}>
                    {answer(graph)}
                  </Typography>
                  <Typography variant="body2" sx={{ mt: 0.5 }}>
                    {ui.chanceItWasNot(personName)}: <b>{answer(doubt)}</b>
                  </Typography>
                  {split && (
                    <Typography variant="body2" color="text.secondary">
                      {split}
                    </Typography>
                  )}
                </Stack>
              ),
            },
            inputs: [],
            folds: false,
            startOpen: true,
          }}
        />
      </Stack>
    </NestRoot>
    </FoldsContext.Provider>
    </ParamsEditContext>
  )
}
