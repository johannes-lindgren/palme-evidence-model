import { useMemo, type ReactNode } from 'react'
import { Box, Stack, Tooltip, Typography } from '@mui/material'
import { canSwitch, failed, graphNodes, inputsUsed, map, refsFrom, refsIn, type Chain, type GraphResult, type Result as Value, type StepResult, type TreeResult } from '@repo/calc'
import { ChainFormula, chainNode, Connector, graphNode, Legend, named, NestRoot, NodeTree, treeNode, type GraphViewContext, type ViewNode, Rolling, GraphOpChip, useGraphFolds } from '@repo/calc-view'
import { useI18n, type Text } from '../i18n'
import { chainOf, treesOf, type Result } from '../model/bayes'
import { likelihoodId, priorId } from '../model/ast'
import { PRIOR } from '../model/evidenceUse'
import { doubtOf, graphInputs, inputsUsed as personInputs, personGraphResult, REFERENCE, switchable, type GraphWords } from '../model/personGraph'
import { flattenTree, PRIOR_STEPS, type Hypothesis, type Model, type TreeMember, type Values } from '../model/types'
import { evidenceCard } from './EvidenceNode'
import { inputsFor, isRelative, who } from './explain'
import { ParamSummary } from './ParamField'
import ParamsCard from './ParamsCard'
import { ITEM_ARGUMENT } from '../data/texts'
import { FoldsContext, useCalcContext } from './calcContext'
import { BoxControls, EvidenceControls, ParamsEditContext } from './evidenceSwitch'
import { sharedResults } from './sharedCalcs'
import { sharedInputs } from './sharedCalcs'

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

    // The shared calculations (counts above the tabs), which a chain here can build on.
    const facts: Record<string, TreeResult<Text>> = model.facts
      ? treesOf(
          model,
          model.facts.flatMap((s) => s.trees),
          values,
        )
      : {}
    // The words on every card's switch.
    const labels = { toggleLabel: ctx.toggleLabel, displayLabel: ctx.displayLabel }
    // A chain as nodes. A step that uses a shared calculation has it as an input above it, in full (closed at first).
    const chainWithFacts = (chain: Chain<Text>, key: string, own: Record<string, TreeResult<Text>> = {}): ViewNode =>
      chainNode(chainOf(model, chain, values, refsFrom({ ...facts, ...own })), ctx, key)

    // The same as one formula; a single value has none.
    const priorFormula = (): ReactNode => {
      const chain = model.start?.(h.id)
      // Named as the boxes of the same chain are (priorInput), so its links find them.
      return chain && model.facts && <ChainFormula r={chainOf(model, chain, values, refsFrom(facts))} ctx={ctx} id={`${h.id}.prior`} />
    }

    // The starting probability: the count above (people), then why this person is one of them; else the value alone.
    const priorInput = (): ViewNode => {
      const chain = model.start?.(h.id)
      if (chain && model.facts) return chainWithFacts(chain, `${h.id}.prior`)
      return {
        key: `${h.id}.prior`,
        card: {
          onClick: openPrior,
          label: ui.probBefore(name),
          title: ui.probBefore(name),
          description: priorItem && t(priorItem.summary ?? priorItem.description),
          value: true,
          body: priorItem && <ParamSummary inputs={model.inputs.filter((i) => priorItem.inputs.includes(i.id))} values={values} />,
        },
        inputs: [],
        out: chance(result.prior[h.id]),
        folds: false,
        startOpen: true,
      }
    }

    // His likelihood for a piece of evidence: its own card, with how it was worked out (its own calculation, or the
    // shared ones it uses) above it, closed at first.
    const likelihood = (id: string): ViewNode | undefined => {
      const item = treeItems.find((i) => i.id === id)
      if (!item) return undefined
      const r = full.items.find((x) => x.id === item.id)
      // The shared calculations its likelihood uses.
      const lt = model.trees.find((x) => x.id === likelihoodId(item.id, h.id))
      const calcIds = lt ? [...refsIn(lt)].filter((x) => facts[x]) : []
      const own = model.itemCalc?.(item.id, h.suspect ?? h.id, values)
      const parts = own ? treesOf(model, own.parts, values) : {}
      const ownInputs = own
        ? [
            ...Object.values(parts).flatMap((p) => p.steps),
            ...chainOf(model, own.chain, values, refsFrom({ ...facts, ...parts })).steps,
            // Inputs of the shared calculations it draws.
            ...own.chain.steps.flatMap((s) => {
              const o = s.op === 'start' ? s.value : 'by' in s ? s.by : undefined
              return typeof o === 'object' && 'ref' in o && facts[o.ref] ? facts[o.ref].steps : []
            }),
          ].flatMap(stepInputs)
        : []
      const lik = r?.likelihood[h.id]
      // The same value, or the same error where neither has one.
      const sameAs = (x: Value) => !!lik && (lik.ok && x.ok ? Math.abs(x.value - lik.value) <= 1e-9 * Math.max(1, Math.abs(lik.value)) : !lik.ok && !x.ok && x.error.kind === lik.error.kind)
      const shared = sharedResults(model, values)
      const single = calcIds.length === 1 ? shared[calcIds[0]] : undefined
      const formula = own
        ? // Named as the boxes of the same chain are (source, below), so its links find them.
          <ChainFormula r={chainOf(model, own.chain, values, refsFrom({ ...facts, ...parts }))} ctx={ctx} id={`${id}:${h.id}.own`} />
        : single && sameAs(single)
          ? <ChainFormula r={single} ctx={ctx} symbol={single.tree.symbol} />
          : undefined
      // Neither of those: the model's own calculation of this likelihood, drawn as it is. So a likelihood never ends
      // an arrow while there is a calculation behind it.
      const drawnAsIs = !own && !(single && sameAs(single)) && lt ? full.trees[lt.id] : undefined
      const shown = new Set([...calcIds.flatMap((c) => [...sharedInputs(model, values, c)]), ...ownInputs, ...(drawnAsIs ? inputsUsed(drawnAsIs) : [])])
      // Likelihoods are probabilities, unless they are densities or ratios to a given male (some above 1).
      const relative = !!r && isRelative(r)
      const on = !!r
      const key = `${id}:${h.id}`
      const { value: _value, ...card } = evidenceCard({
        item,
        model,
        values,
        on,
        onOpen,
        title: model.likelihoodTitles?.[item.id] ?? model.treeTitles?.[item.id],
        line: h.suspect ? ITEM_ARGUMENT[item.id]?.[h.suspect] : undefined,
        inputs: inputsFor(model, item, values, h.id).filter((x) => !shown.has(x)),
        factor: relative && !own && (
          <Typography variant="caption" color="text.secondary">
            {ui.relativeNote}
          </Typography>
        ),
        t,
        ui,
      })
      // How it was worked out: its own calculation, or the one shared calculation it is. That calculation's last box is
      // this card, named by the evidence; no card around it that would only pass its value on.
      const source = own ? chainWithFacts(own.chain, `${key}.own`, parts) : single && sameAs(single) ? treeNode(single, ctx) : drawnAsIs ? chainNode(drawnAsIs, ctx, `${key}.calc`, {}, drawnAsIs.tree.symbol) : undefined
      if (!source) return { key, card: { ...card, value: true }, inputs: [], folds: false, startOpen: true }
      const joins = source.inputs.length > 0
      return named(
        source,
        { ...card, body: (source.card.body || card.body) && <>{source.card.body}{card.body}</> },
        {
          key,
          // Closed at first: the tree reads as its pieces of evidence and their values.
          startOpen: false,
          folds: joins,
          // Its own calculation drawn as it is keeps that calculation's formula.
          formula: joins && formula ? <Box sx={{ opacity: on ? 1 : 0.55 }}>{formula}</Box> : drawnAsIs ? source.formula : undefined,
          ...labels,
        },
      )
    }

    // The starting probability, closed at first: the count above, then why this person is one of them; its last box
    // named by the start.
    const startMember = top.find((m) => flattenTree(typeof m === 'string' ? [m] : m.members).includes(PRIOR_STEPS))
    const start = (r?: GraphResult<string>): ViewNode => {
      // Its group's title and text when the start is one, else "Starting probability: <name>".
      const group = startMember && typeof startMember !== 'string' ? startMember : undefined
      const text = group && (group.short ?? group.description)
      const prior = priorInput()
      const joins = prior.inputs.length > 0
      return named(
        prior,
        { title: group ? t(group.title) : ui.startOf(name), description: text && t(text), stacked: true, sx: { flex: 1 }, ...(r && { leading: gctx.controls?.(r) }) },
        { key: group?.id ?? `${h.id}.start`, folds: joins, startOpen: false, formula: joins ? priorFormula() : undefined, ...labels },
      )
    }
    // A piece of evidence worked out by its own calculation, shown first as one formula: the calculation's last box,
    // named by the evidence.
    const formulaCard = (id: string, r: GraphResult<string>): ViewNode | undefined => {
      const own = model.itemCalc?.(id, h.suspect ?? h.id, values)
      const part = own?.parts[own.parts.length - 1]
      if (!own || !part) return undefined
      const parts = treesOf(model, own.parts, values)
      return named(
        chainNode(parts[part.id], ctx, `${r.node.id}.c`),
        { title: r.node.title, stacked: true, leading: gctx.controls?.(r), sx: { flex: 1 } },
        { key: r.node.id, folds: true, startOpen: false, formula: <ChainFormula r={parts[part.id]} ctx={ctx} symbol={parts[part.id].tree.symbol} />, ...labels },
      )
    }
    return { start, likelihood, formulaCard }
  }

  // The whole calculation as one graph: every value the tree shows is a node of it, every node names all its inputs.
  const refName = t(model.hypotheses.find((x) => x.id === REFERENCE)?.name ?? REFERENCE).toLowerCase()
  const words: GraphWords = {
    // His own cases by their case name when he has several (Andersson alone, hired); otherwise as the tab names him.
    name: (h) => (cases.length > 1 && cases.includes(h) ? t(h.name) : cases.includes(h) ? who(h, t) : t(h.name)),
    item: (id) => t(model.treeTitles?.[id] ?? model.items.find((i) => i.id === id)?.short ?? id),
    group: (m) => ({ title: t(m.title), description: (m.short ?? m.description) && t(m.short ?? m.description!) }),
    person: (h) => t(h.short),
    startOf: ui.startOf,
    startsNote: ui.startsNote,
    evidence: ui.forkJoin,
    evidenceNote: ui.forkJoinNote(refName),
    ifHim: ui.likHim,
    ifReference: ui.likRef(refName),
    others: ui.othersTitle,
    othersNote: ui.othersNote(refName),
    chanceItWas: ui.chanceItWas,
    bayes: ui.overview.result,
    shareNote: ui.shareNote,
    weight: ui.weightOf,
    weightNote: ui.weightNote,
    sumNote: ui.sumNote,
  }
  const graph = personGraphResult(model, full, hypId, words, off)
  // The nodes that can be switched off: each input whose operator has an identity at its place.
  const switchHere = new Set(graphNodes(graph).flatMap((x) => x.inputs.filter((_, n) => canSwitch(x.node.op, n)).map((c) => c.node.id)))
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
        case 'probabilities':
          // Every case's probability: a list, which adds up to 100%.
          return ui.casesInAll(r.entries?.length ?? 0)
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
    // A piece of evidence or a group of them: the same controls as every other box that stands for evidence, the pencil
    // that opens it (its model, inputs, maths and sources) and its switch, counted or off (x1).
    controls: (r) => {
      const itemId = r.node.op === 'ratio' ? r.node.id.split('/').at(-1) : undefined
      const open = itemId && model.items.some((i) => i.id === itemId) ? itemId : undefined
      if (open || switchable(r).length > 0) return <EvidenceControls ids={switchable(r)} open={open} />
      // Any other box: the pencil that opens the box itself, when it depends on a parameter (found by walking the
      // calculations it uses), and a switch when the operator it goes into has an identity.
      const ids = graphInputs(r, full.trees)
      const switchId = switchHere.has(r.node.id) ? r.node.id : undefined
      return ids.length > 0 || switchId ? <BoxControls switchId={switchId} params={ids} title={typeof r.node.title === 'string' ? r.node.title : ''} /> : undefined
    },
    // A piece of evidence or a group of them: counted, or switched off (×1). Switched off, the switch stays in sight.
    // The same switch as every other box that stands for evidence.
    custom: (r) => {
      const [, a, b] = leafOf(r.node.id)
      if (r.node.view === 'start') return cardsOf(a).start(r)
      if (r.node.view === 'likelihood') return cardsOf(b).likelihood(a)
      if (r.node.view === 'formula') {
        const [, item, hyp] = leafOf(r.inputs[0].node.id)
        return cardsOf(hyp).formulaCard(item, r)
      }
      return undefined
    },
  }
  // The tree up to Bayes' rule (every case's probability); its last step, his case picked out, is the result's card.
  const bayesRule = graph.node.op === 'select' ? graph.inputs[0] : graph
  const root = graphNode(bayesRule, gctx)
  const doubt = doubtOf(graph)
  // Every input his probability moves with, read off the model (see inputsUsed).
  const enabled = useMemo(() => new Set(result.items.map((i) => i.id)), [result])
  const used = useMemo(() => personInputs(model, values, enabled, hypId), [model, values, enabled, hypId])
  // His cases' split: with the same evidence, in the ratio of their starting probabilities (from the graph's start nodes).
  const mine = bayesRule.node.op === 'normalise' && bayesRule.inputs.length === 2 ? bayesRule.inputs[0] : undefined
  const starts = mine?.inputs[0]?.node.op === 'sum' ? mine.inputs[0] : undefined
  const split =
    starts?.ok && starts.value > 0 && graph.ok
      ? starts.inputs.map((s, n) => `${t(cases[n].name)}: ${chance(map(s, (x) => (x / starts.value) * graph.value))}`).join(' · ')
      : undefined

  return (
    // Every pencil in his tree opens these values, and changes them as an edit anywhere does.
    <ParamsEditContext value={{ inputs: model.inputs, values, onChange }}>
    <FoldsContext.Provider value={startFolds}>
    <NestRoot>
      <Stack sx={{ alignItems: 'center' }}>
        {/* Its own box, apart from the cards, top left: not read as part of the tree. */}
        <Legend title={ui.legendTitle} labels={ui.legend} operators={ui.operators} sx={{ alignSelf: 'flex-start', mb: 3 }} />
        {/* One box holding every input his probability depends on, with one arrow into the tree. */}
        <ParamsCard title={ui.frame.inputs} description={ui.frame.inputsText(personName)} ids={used.map((i) => i.id)} scenario={scenario} />
        <Connector />
        <NodeTree root={root} folds={folds} />
        {/* The result on the arrow after the last operation, into the output. */}
        <Connector
          label={
            <Box component="span" sx={{ fontSize: '1.3rem' }}>
              <Rolling>{root.out}</Rolling>
            </Box>
          }
          between
          error={root.error}
        />
        <NodeTree
          root={{
            key: 'result',
            // An operation on the value above it (his case picked out): the chip sits on the arrow in.
            arrowIn: graph.node.op === 'select',
            // Labelled by what it is, the end result; the answer large, how sure and his cases' split under it.
            card: {
              value: true,
              title: ui.chanceItWas(personName),
              ...(graph.node.op === 'select' && {
                // An operation, its chip on the arrow in (as a chain's step), not a value.
                value: false,
                description: ui.pickNote,
                corner: (
                  <Tooltip title={ui.opTitles.select} arrow>
                    <Box component="span" sx={{ display: 'inline-flex', cursor: 'help' }}>
                      <GraphOpChip op="select" />
                    </Box>
                  </Tooltip>
                ),
              }),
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
