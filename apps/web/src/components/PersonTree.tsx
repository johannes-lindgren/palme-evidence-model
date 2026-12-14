import { useMemo, type ReactNode } from 'react'
import { Box, Stack, Typography } from '@mui/material'
import { evaluateChain, evaluateGraph, evaluateTrees, refsFrom, type Chain, type GraphResult, type StepResult, type TreeResult } from '@repo/calc'
import { CalcTreeView, ChainFormula, chainBlocks, Column, Connector, graphBlock, Legend, NestRoot, operation, TreeNode, type Block, type GraphViewContext, OnOffToggle, Rolling, Tex, useGraphFolds } from '@repo/calc-view'
import { useI18n, type Text } from '../i18n'
import type { Result } from '../model/bayes'
import { calcsOf, inputsOf } from '../model/terms'
import { doubtOf, inputsUsed, personGraph, REFERENCE, switchable, type GraphWords } from '../model/personGraph'
import { flattenTree, PRIOR_STEPS, type Hypothesis, type Model, type TreeMember, type Values } from '../model/types'
import EditButton from './EditButton'
import EvidenceNode from './EvidenceNode'
import { inputsFor, who } from './explain'
import { ParamRow, ParamSummary } from './ParamField'
import ParamsCard from './ParamsCard'
import { ITEM_ARGUMENT } from '../data/texts'
import { useCalcContext } from './calcContext'
import SharedCalc from './SharedCalc'
import SwitchNode from './SwitchNode'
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
  /** Switches pieces of evidence off (×1) or back on. */
  onSwitch: (ids: string[], off: boolean) => void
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
export default function PersonTree({ model, result, full, off, hypId, values, onChange, onSwitch, onOpen, scenario }: Props) {
  const { t, ui, f } = useI18n()
  // Every card that unfolds into a calculation offers it as boxes or as one formula.
  const ctx = useCalcContext(model, values, onOpen)
  const shown = model.hypotheses.find((x) => x.id === hypId)!
  // A person with more than one case (Andersson alone, Andersson hired): each case is a branch, and the tab adds them up.
  const cases = shown.suspect ? model.hypotheses.filter((x) => x.suspect === shown.suspect) : [shown]
  /** One case's own cards (Andersson alone): its starting probability, and its likelihood for each piece of evidence. */
  const caseCards = (h: Hypothesis) => {
    const name = who(h, t)
    // The evidence that sets this person's probability before the evidence: the item counted in the
    // prior that shares most inputs with their prior (the pool; for Engström, being at the scene).
    const priorInputs = inputsOf(result.priorTerms[h.id])
    const priorItem = model.items
      .filter((i) => i.countedIn === 'prior')
      .map((i) => ({ i, n: i.inputs.filter((x) => priorInputs.has(x)).length }))
      .filter((x) => x.n > 0)
      .sort((a, b) => b.n - a.n)[0]?.i
    const openPrior = priorItem && onOpen && (() => onOpen(priorItem.id))

    // The layout: the model's tree, then any tree item it doesn't list.
    const treeItems = model.items.filter((i) => i.set === 'A' && i.breakdown)
    const layout = model.treeFor?.(h.id) ?? model.tree ?? []
    const listed = new Set(flattenTree(layout))
    const top: TreeMember[] = [...(listed.has(PRIOR_STEPS) ? [] : [PRIOR_STEPS]), ...layout, ...treeItems.filter((i) => !listed.has(i.id)).map((i) => i.id)]

    // The shared calculations (counts above the tabs), which a chain here can build on.
    const facts: Record<string, TreeResult<Text>> = model.facts
      ? evaluateTrees(
          model.facts.flatMap((s) => s.trees),
          values,
        )
      : {}
    // A chain's boxes. A step that uses a shared calculation shows all of it, as if written here; when it multiplies or divides by it, its corner says so.
    const chainWithFacts = (chain: Chain<Text>, own: Record<string, TreeResult<Text>> = {}): Block[] => {
      const evaluated = evaluateChain(chain, values, refsFrom({ ...facts, ...own }))
      return chainBlocks(evaluated, ctx).map((b, n) => {
        const s = chain.steps[n]
        const o = s.op === 'start' ? s.value : 'by' in s ? s.by : undefined
        const ref = typeof o === 'object' && 'ref' in o ? o.ref : undefined
        if (!ref || !facts[ref] || own[ref]) return b
        return {
          ...b,
          node: <SharedCalc key={n} treeId={ref} model={model} values={values} onOpen={onOpen} hideResult startCollapsed corner={s.op === 'start' ? undefined : operation(evaluated.steps[n], ctx)} />,
        }
      })
    }

    // The starting probability: the count above (people), then why this person is one of them.
    const startBlocks = (): Block[] | undefined => {
      const chain = model.start?.(h.id, values)
      return chain && model.facts ? chainWithFacts(chain) : undefined
    }

    // The same as one formula: the start chain, or the single value it is.
    const priorFormula = (): ReactNode => {
      const chain = model.start?.(h.id, values)
      const r = chain && model.facts
        ? evaluateChain(chain, values, refsFrom(facts))
        : evaluateChain({ steps: [{ op: 'start', title: ui.probBefore(name), value: result.prior[h.id], unit: 'probability' }] }, values)
      return <ChainFormula r={r} ctx={ctx} />
    }

    const priorBoxes = (): Block[] =>
      startBlocks() ?? [
        {
          out: f.chance(result.prior[h.id]),
          node: (
            <TreeNode
              key="prior"
              onClick={openPrior}
              label={ui.probBefore(name)}
              title={ui.probBefore(name)}
              description={priorItem && t(priorItem.summary ?? priorItem.description)}
              value
              body={priorItem && <ParamSummary inputs={model.inputs.filter((i) => priorItem.inputs.includes(i.id))} values={values} />}
            />
          ),
        },
      ]

    const itemBox = (id: string): Block[] => {
      const item = treeItems.find((i) => i.id === id)
      if (!item) return []
      const r = full.items.find((x) => x.id === item.id)
      let calcIds: string[] = []
      try {
        const term = item.breakdown!(values)[h.id]
        calcIds = term ? [...calcsOf(term)] : []
      } catch {
        calcIds = []
      }
      // The item's own calculation for this suspect (e.g. his apparent age, then the fit): drawn inside the node.
      const own = model.itemCalc?.(item.id, h.suspect ?? h.id, values)
      let ownBlocks: Block[] = []
      if (own) {
        const parts = evaluateTrees(own.parts, values)
        // A chain that starts from the last part's result just continues it: no box for the start.
        const first = own.chain.steps[0]
        const last = own.parts[own.parts.length - 1]
        const continues = first?.op === 'start' && typeof first.value === 'object' && 'ref' in first.value && first.value.ref === last?.id
        ownBlocks = [
          ...own.parts.map((p) => ({
            node: <CalcTreeView key={p.id} result={parts[p.id]} ctx={ctx} hideResult startCollapsed />,
            out: ctx.format(parts[p.id].value, parts[p.id].unit),
          })),
          ...chainWithFacts(own.chain, parts).slice(continues ? 1 : 0),
        ]
      }
      const ownInputs = own
        ? [
            ...Object.values(evaluateTrees(own.parts, values)).flatMap((p) => p.steps),
            ...evaluateChain(own.chain, values, refsFrom({ ...facts, ...evaluateTrees(own.parts, values) })).steps,
            // Inputs of the shared calculations it draws.
            ...own.chain.steps.flatMap((s) => {
              const o = s.op === 'start' ? s.value : 'by' in s ? s.by : undefined
              return typeof o === 'object' && 'ref' in o && facts[o.ref] ? facts[o.ref].steps : []
            }),
          ].flatMap(stepInputs)
        : []
      const lik = r?.likelihood[h.id]
      const sameAs = (x: number | undefined) => lik !== undefined && x !== undefined && Math.abs(x - lik) <= 1e-9 * Math.max(1, Math.abs(lik))
      const single = calcIds.length === 1 ? sharedResults(model, values)[calcIds[0]] : undefined
      const formula = own
        ? <ChainFormula r={evaluateChain(own.chain, values, refsFrom({ ...facts, ...evaluateTrees(own.parts, values) }))} ctx={ctx} />
        : single && sameAs(single.value)
          ? <ChainFormula r={single} ctx={ctx} symbol={single.tree.symbol} />
          : undefined
      const shown = new Set([...calcIds.flatMap((c) => [...sharedInputs(model, values, c)]), ...ownInputs])
      // Likelihoods are probabilities, unless they are densities or ratios to a given male (some above 1).
      const relative = !!r && (r.density || Object.values(r.likelihood).some((x) => x > 1))
      const evidence: Block = {
        node: (
          <EvidenceNode
            key={id}
            item={item}
            model={model}
            values={values}
            on={!!r}
            onOpen={onOpen}
            title={model.likelihoodTitles?.[item.id] ?? model.treeTitles?.[item.id]}
            line={h.suspect ? ITEM_ARGUMENT[item.id]?.[h.suspect] : undefined}
            inputs={inputsFor(model, item, values, h.id).filter((id) => !shown.has(id))}
            formula={formula}
            calcs={ownBlocks.length > 0 ? <Column blocks={ownBlocks} /> : calcIds.length > 0 && calcIds.map((c) => <SharedCalc key={c} treeId={c} model={model} values={values} onOpen={onOpen} startCollapsed />)}
            // A likelihood is a value: no corner (a chip there would read as an operation on the comparison below, which lists it).
            value
            factor={
              relative &&
              ownBlocks.length === 0 && (
                <Typography variant="caption" color="text.secondary">
                  {ui.relativeNote}
                </Typography>
              )
            }
          />
        ),
      }
      return [evidence]
    }

    // The starting probability as one folded card: the count above, then why this person is one of them.
    const startMember = top.find((m) => flattenTree(typeof m === 'string' ? [m] : m.members).includes(PRIOR_STEPS))
    const start = (): ReactNode => {
      if (startMember && typeof startMember !== 'string') {
        return (
          <SwitchNode
            key={startMember.id}
            title={t(startMember.title)}
            description={(startMember.short ?? startMember.description) && t(startMember.short ?? startMember.description!)}
            value
            stacked
            formula={priorFormula()}
            inside={<Column blocks={priorBoxes()} />}
            exit
            startCollapsed
            sx={{ flex: 1 }}
            toggleLabel={ctx.toggleLabel}
          />
        )
      }
      return <SwitchNode key="start" title={ui.startOf(name)} value stacked formula={priorFormula()} inside={<Column blocks={priorBoxes()} />} exit startCollapsed sx={{ flex: 1 }} toggleLabel={ctx.toggleLabel} />
    }
    // His likelihood for a piece of evidence: its own card, with how it was worked out and its sources.
    const likelihood = (id: string): ReactNode => itemBox(id)[0]?.node
    // A piece of evidence as one card: its title and factor, unfolding to its own calculation as one formula.
    const formulaCard = (id: string, r: GraphResult<string>): ReactNode => {
      const own = model.itemCalc?.(id, h.suspect ?? h.id, values)
      const part = own?.parts[own.parts.length - 1]
      if (!own || !part) return undefined
      const parts = evaluateTrees(own.parts, values)
      return (
        <SwitchNode
          key={r.node.id}
          title={r.node.title}
          value
          stacked
          startCollapsed
          startFormula
          leading={gctx.actions?.(r)}
          switches={gctx.switches?.(r)}
          formula={<ChainFormula r={parts[part.id]} ctx={ctx} symbol={parts[part.id].tree.symbol} />}
          inside={<Column blocks={chainBlocks(parts[part.id], ctx)} />}
          sx={{ flex: 1 }}
          toggleLabel={ctx.toggleLabel}
        />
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
    sumNote: ui.sumNote,
  }
  const graph = evaluateGraph(personGraph(model, full, hypId, words, off))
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
    return !!r && (r.density || Object.values(r.likelihood).some((x) => x > 1))
  }
  const folds = useGraphFolds()
  const gctx: GraphViewContext<string> = {
    label: (l) => l,
    folds,
    toggleLabel: ctx.toggleLabel,
    displayLabel: ctx.displayLabel,
    formulaWhere: ctx.formulaWhere,
    format: (r) => {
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
    chip: (op) =>
      op === 'normalise' ? (
        <Box component="span" sx={{ fontSize: '1.1rem', lineHeight: 1 }}>
          <Tex latex={ui.shareChip} />
        </Box>
      ) : op === 'ratio' ? (
        'a ÷ b'
      ) : (
        <Box component="span" sx={{ fontSize: '1.4rem', lineHeight: 1, fontFamily: 'KaTeX_Main, serif' }}>
          {op === 'sum' ? 'Σ' : 'Π'}
        </Box>
      ),
    opName: (op) => ui.opNames[op],
    opTitle: (op) => ui.opTitles[op],
    // A piece of evidence: a pencil in its top left corner that opens it (its model, inputs, maths and sources).
    actions: (r) => {
      const itemId = r.node.op === 'ratio' ? r.node.id.split('/').at(-1) : undefined
      return onOpen && itemId && model.items.some((i) => i.id === itemId) ? <EditButton label={ui.editEvidence} onClick={() => onOpen(itemId)} /> : undefined
    },
    // A piece of evidence or a group of them: counted, or switched off (×1). Switched off, the switch stays in sight.
    switches: (r) =>
      switchable(r).length > 0 ? (
        <Box className={r.node.off ? 'stays' : undefined} sx={{ display: 'flex' }}>
          <OnOffToggle on={!r.node.off} onChange={(on) => onSwitch(switchable(r), !on)} labels={{ on: ui.evidenceOn, off: ui.evidenceOff }} />
        </Box>
      ) : undefined,
    custom: (r) => {
      const [, a, b] = leafOf(r.node.id)
      if (r.node.view === 'start') return cardsOf(a).start()
      if (r.node.view === 'likelihood') return cardsOf(b).likelihood(a)
      if (r.node.view === 'formula') {
        const [, item, hyp] = leafOf(r.inputs[0].node.id)
        return cardsOf(hyp).formulaCard(item, r)
      }
      return undefined
    },
  }
  const body = graphBlock(graph, gctx)
  const doubt = doubtOf(graph)
  // Every input his probability moves with, read off the model (see inputsUsed).
  const enabled = useMemo(() => new Set(result.items.map((i) => i.id)), [result])
  const used = useMemo(() => inputsUsed(model, values, enabled, hypId), [model, values, enabled, hypId])
  // His cases' split: with the same evidence, in the ratio of their starting probabilities (from the graph's start nodes).
  const starts = graph.node.op === 'normalise' && graph.inputs[0].node.op === 'sum' ? graph.inputs[0] : undefined
  const split = starts ? starts.inputs.map((s, n) => `${t(cases[n].name)}: ${f.chance((s.value / starts.value) * graph.value)}`).join(' · ') : undefined

  return (
    <NestRoot>
      <Stack sx={{ alignItems: 'center' }}>
        {/* Its own box, apart from the cards, top left: not read as part of the tree. */}
        <Legend title={ui.legendTitle} labels={ui.legend} operators={ui.operators} sx={{ alignSelf: 'flex-start', mb: 3 }} />
        {/* One box holding every input his probability depends on, with one arrow into the tree. */}
        <ParamsCard title={ui.frame.inputs} description={ui.frame.inputsText(used.length, model.inputs.length, personName)} scenario={scenario}>
          <Stack spacing={0.75}>
            {used.map((input) => (
              <ParamRow key={input.id} input={input} value={values[input.id]} onChange={(x) => onChange(input.id, x)} values={values} onSet={onChange} />
            ))}
          </Stack>
        </ParamsCard>
        <Connector />
        {body.node}
        {/* The result on the arrow after the last operation, into the output. */}
        <Connector
          label={
            <Box component="span" sx={{ fontSize: '1.3rem' }}>
              <Rolling>{body.out}</Rolling>
            </Box>
          }
          between
        />
        <TreeNode
          value
          // Labelled by what it is, the end result; the answer large, how sure and his cases' split under it.
          title={ui.chanceItWas(personName)}
          body={
            <Stack sx={{ alignItems: 'center' }}>
              <Typography component="div" sx={{ fontSize: '2.4rem', fontWeight: 700, lineHeight: 1.15, fontVariantNumeric: 'tabular-nums' }}>
                <Rolling>{f.chance(graph.value)}</Rolling>
              </Typography>
              <Typography variant="body2" sx={{ mt: 0.5 }}>
                {ui.chanceItWasNot(personName)}: <b><Rolling>{f.chance(doubt)}</Rolling></b>
              </Typography>
              {split && (
                <Typography variant="body2" color="text.secondary">
                  {split}
                </Typography>
              )}
            </Stack>
          }
        />
      </Stack>
    </NestRoot>
  )
}
