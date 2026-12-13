import { Stack, Typography } from '@mui/material'
import { evaluateChain, evaluateTrees, refsFrom, type Chain, type StepResult, type TreeResult } from '@repo/calc'
import { CalcTreeView, chainBlocks, Column, NestRoot, NodeCard, operation, TreeNode, type Block } from '@repo/calc-view'
import { useI18n, type Text } from '../i18n'
import type { Result } from '../model/bayes'
import { calcsOf, inputsOf } from '../model/terms'
import { flattenTree, PRIOR_STEPS, type Model, type TreeGroup, type TreeMember, type Values } from '../model/types'
import EvidenceNode from './EvidenceNode'
import { factorOf, inputsFor, likelihoodOfRest, who } from './explain'
import { ParamSummary } from './ParamField'
import { ITEM_ARGUMENT } from '../data/texts'
import { useCalcContext } from './calcContext'
import SharedCalc from './SharedCalc'
import { sharedInputs } from './sharedCalcs'

/** The inputs a step reads, with those of its branches. */
const stepInputs = (s: StepResult<Text>): string[] => [...s.inputs, ...(s.branches ?? []).flatMap((b) => b.steps.flatMap(stepInputs))]

interface Props {
  model: Model
  result: Result
  hypId: string
  values: Values
  onChange: (id: string, x: number) => void
  onToggle: (id: string) => void
  /** Open a piece of evidence (its math and sources). */
  onOpen?: (itemId: string) => void
}

/**
 * One person's path, top to bottom: the starting probability step by step, each piece of evidence,
 * the final probability. A box describes one step; the arrow under it carries the probability so far.
 * Groups are nodes too: their inside is their boxes, their value the boxes combined.
 * How each piece was worked out starts folded, so the tree first reads as its main pieces and their values.
 */
export default function PersonTree({ model, result, hypId, values, onOpen }: Props) {
  const { t, ui, f } = useI18n()
  // No formulas here: the tree is for the pieces and their values; the maths is in the evidence's dialog.
  const ctx = { ...useCalcContext(model, values, onOpen), formulas: false }
  const h = model.hypotheses.find((x) => x.id === hypId)!
  const name = who(h, t)
  // A person with more than one case (Andersson alone, Andersson hired): the result names the case; "not" means not him at all.
  const cases = h.suspect ? model.hypotheses.filter((x) => x.suspect === h.suspect) : [h]
  const caseName = cases.length > 1 && h.branch === 'lone' ? t(h.name) : name
  const personName = cases.length > 1 ? t(cases.find((x) => x.branch === 'lone')?.short ?? h.short) : name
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
      return { ...b, node: <SharedCalc key={n} treeId={ref} model={model} values={values} onOpen={onOpen} hideResult startCollapsed formulas={false} corner={s.op === 'start' ? undefined : operation(evaluated.steps[n], ctx)} /> }
    })
  }

  // The starting probability: the count above (people), then why this person is one of them.
  const startBlocks = (): Block[] | undefined => {
    const chain = model.start?.(h.id, values)
    return chain && model.facts ? chainWithFacts(chain) : undefined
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
            corner={f.chance(result.prior[h.id])}
            body={priorItem && <ParamSummary inputs={model.inputs.filter((i) => priorItem.inputs.includes(i.id))} values={values} />}
          />
        ),
      },
    ]

  // The probability after each box, carried through boxes that aren't counted.
  const outAfter = new Map<string, number>()
  let p = result.prior[h.id]
  for (const id of flattenTree(top)) {
    const r = result.items.find((x) => x.id === id)
    if (r) p = r.after[h.id]
    outAfter.set(id, p)
  }

  const itemBox = (id: string): Block[] => {
    const item = treeItems.find((i) => i.id === id)
    if (!item) return []
    const r = result.items.find((x) => x.id === item.id)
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
        ...own.parts.map((p) => ({ node: <CalcTreeView key={p.id} result={parts[p.id]} ctx={ctx} hideResult startCollapsed />, out: ctx.format(parts[p.id].value, parts[p.id].unit) })),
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
    const shown = new Set([...calcIds.flatMap((c) => [...sharedInputs(model, values, c)]), ...ownInputs])
    // Likelihoods are probabilities, unless they are densities or ratios to a given male (some above 1).
    const relative = !!r && (r.density || Object.values(r.likelihood).some((x) => x > 1))
    const show = (x: number) => (relative ? f.frac(x) : f.chance(x))
    const mine = r?.likelihood[h.id]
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
          calcs={ownBlocks.length > 0 ? <Column blocks={ownBlocks} /> : calcIds.length > 0 && calcIds.map((c) => <SharedCalc key={c} treeId={c} model={model} values={values} onOpen={onOpen} startCollapsed formulas={false} />)}
          corner={mine !== undefined && show(mine)}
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
    if (!r || mine === undefined) return [{ ...evidence, out: f.chance(outAfter.get(id)!) }]
    const compare: Block = {
      out: f.chance(outAfter.get(id)!),
      node: (
        <TreeNode
          key={`${id}-compare`}
          title={t(model.treeTitles?.[item.id] ?? item.short)}
          corner={factorOf(r, h.id, f)}
          body={
            <>
              <Typography variant="body2">{ui.ifHim(show(mine))}</Typography>
              <Typography variant="body2">{ui.ifSomeoneElse(show(likelihoodOfRest(r, h.id)))}</Typography>
              <Typography variant="caption" color="text.secondary" component="div">
                {ui.restNote}
              </Typography>
            </>
          }
        />
      ),
    }
    return [evidence, compare]
  }

  // A group's combined factor (evidence only; a group with the starting probability has none).
  const groupFactor = (g: TreeGroup): string | undefined => {
    const ids = flattenTree(g.members)
    if (ids.includes(PRIOR_STEPS)) return undefined
    const counted = ids.map((id) => result.items.find((x) => x.id === id)).filter((r) => !!r)
    if (!counted.length) return undefined
    const odds = (p: number) => p / (1 - p)
    return f.factor(odds(counted[counted.length - 1].after[h.id]) / odds(counted[0].before[h.id]))
  }

  // A group's value: its combined factor; for the starting probability, that probability.
  const groupValue = (g: TreeGroup): string | undefined => (flattenTree(g.members).includes(PRIOR_STEPS) ? f.chance(result.prior[h.id]) : groupFactor(g))
  const blocks = (m: TreeMember): Block[] => {
    if (typeof m === 'string') return m === PRIOR_STEPS ? priorBoxes() : itemBox(m)
    const inner = m.members.flatMap(blocks)
    return [
      {
        out: inner[inner.length - 1]?.out,
        node: (
          <TreeNode
            key={m.id}
            title={t(m.title)}
            description={m.description && t(m.description)}
            corner={groupValue(m)}
            inside={<Column blocks={inner} />}
            exit
            startCollapsed={m.collapsed}
            toggleLabel={ctx.toggleLabel}
          />
        ),
      },
    ]
  }

  // The last arrow carries no number: the final box shows it.
  const body = top.flatMap(blocks).map((b, n, all) => (n === all.length - 1 ? { node: b.node } : b))

  return (
    <NestRoot>
      <Stack sx={{ alignItems: 'center', maxWidth: 900, mx: 'auto' }}>
        <Column
          blocks={[
            ...body,
            {
              node: (
                <NodeCard key="final" strong>
                  <Typography variant="body2" color="text.secondary">
                    {ui.chanceItWas(caseName)}
                  </Typography>
                  <Typography variant="h4" sx={{ fontWeight: 700 }}>
                    {f.chance(result.posterior[h.id])}
                  </Typography>
                  {/* All his cases together (Andersson alone + Andersson hired): the probability it was him at all. */}
                  {cases.length > 1 && (
                    <>
                      <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                        {ui.chanceItWasAll(personName)}
                      </Typography>
                      <Typography variant="h4" sx={{ fontWeight: 700 }}>
                        {f.chance(cases.reduce((s, x) => s + result.posterior[x.id], 0))}
                      </Typography>
                    </>
                  )}
                  {/* The opposite, summed from the others rather than 1 − p, so a tiny chance survives rounding.
                      For a person, all his cases count as him (Andersson alone and Andersson hired). */}
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                    {ui.chanceItWasNot(personName)}
                  </Typography>
                  <Typography variant="h5" sx={{ fontWeight: 700 }}>
                    {f.chance(Object.entries(result.posterior).reduce((s, [id, p]) => (id === h.id || (h.suspect && model.hypotheses.find((x) => x.id === id)?.suspect === h.suspect) ? s : s + p), 0))}
                  </Typography>
                </NodeCard>
              ),
            },
          ]}
        />
      </Stack>
    </NestRoot>
  )
}
