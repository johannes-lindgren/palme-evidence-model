import { Box, Stack, Typography } from '@mui/material'
import { evaluateChain, evaluateTrees, refsFrom, type Chain, type StepResult, type TreeResult } from '@repo/calc'
import { CalcTreeView, chainBlocks, Column, Fork, Legend, NestRoot, operation, TreeNode, type Block } from '@repo/calc-view'
import { useI18n, type Text } from '../i18n'
import type { Result } from '../model/bayes'
import { calcsOf, inputsOf } from '../model/terms'
import { flattenTree, PRIOR_STEPS, type Model, type TreeGroup, type TreeMember, type Values } from '../model/types'
import EvidenceNode from './EvidenceNode'
import { inputsFor, who } from './explain'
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
      return {
        ...b,
        node: <SharedCalc key={n} treeId={ref} model={model} values={values} onOpen={onOpen} hideResult startCollapsed formulas={false} corner={s.op === 'start' ? undefined : operation(evaluated.steps[n], ctx)} />,
      }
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
            value
            body={priorItem && <ParamSummary inputs={model.inputs.filter((i) => priorItem.inputs.includes(i.id))} values={values} />}
          />
        ),
      },
    ]

  // How much likelier a set of evidence is if it was him than if it was someone else, where someone else is
  // everyone else weighted by their probability before any evidence. It does not depend on the order of the
  // evidence, so independent pieces can sit side by side. Over all the evidence it is exactly what turns his
  // starting odds into his final odds.
  const others = model.hypotheses.filter((x) => x.id !== h.id).map((x) => x.id)
  const lrOver = (ids: string[]): number | undefined => {
    const rs = ids.map((id) => result.items.find((x) => x.id === id)).filter((r) => !!r)
    if (rs.length === 0) return undefined
    const L = (g: string) => rs.reduce((acc, r) => acc * (r.likelihood[g] ?? 0), 1)
    let w = 0
    let sum = 0
    for (const o of others) {
      w += result.prior[o]
      sum += result.prior[o] * L(o)
    }
    return w > 0 ? L(h.id) / (sum / w) : NaN
  }
  const restOver = (id: string): number => {
    const r = result.items.find((x) => x.id === id)
    let w = 0
    let sum = 0
    for (const o of others) {
      w += result.prior[o]
      sum += result.prior[o] * (r?.likelihood[o] ?? 0)
    }
    return sum / w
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
    if (!r || mine === undefined) return [evidence]
    const lr = lrOver([id])
    const compare: Block = {
      node: (
        <TreeNode
          key={`${id}-compare`}
          title={t(model.treeTitles?.[item.id] ?? item.short)}
          corner={mine === 0 ? '×0' : lr !== undefined ? f.factor(lr) : undefined}
          body={
            <>
              <Typography variant="body2">{ui.ifHim(show(mine))}</Typography>
              <Typography variant="body2">{ui.ifSomeoneElse(show(restOver(id)))}</Typography>
              <Typography variant="caption" color="text.secondary" component="div">
                {ui.restNoteBefore}
              </Typography>
            </>
          }
        />
      ),
    }
    return [evidence, compare]
  }

  // A group's value: how much likelier its evidence is if it was him; for the starting probability, that probability.
  const groupValue = (g: TreeGroup): string | undefined => {
    const ids = flattenTree(g.members)
    if (ids.includes(PRIOR_STEPS)) return f.chance(result.prior[h.id])
    const lr = lrOver(ids)
    return lr === undefined ? undefined : f.factor(lr)
  }
  const likelier = (g: TreeGroup): string | undefined => {
    const lr = lrOver(flattenTree(g.members))
    return lr === undefined ? undefined : f.likelier(lr)
  }
  const blocks = (m: TreeMember, fork = false): Block[] => {
    if (typeof m === 'string') return m === PRIOR_STEPS ? priorBoxes() : itemBox(m)
    const inner = m.members.flatMap((x) => blocks(x))
    const isValue = fork || flattenTree(m.members).includes(PRIOR_STEPS)
    return [
      {
        // Into the fork a factor is a value going into Π, in words ("33× likelier"); elsewhere the arrow carries the factor.
        out: fork && !flattenTree(m.members).includes(PRIOR_STEPS) ? likelier(m) : groupValue(m),
        node: (
          <TreeNode
            key={m.id}
            title={t(m.title)}
            description={(m.short ?? m.description) && t(m.short ?? m.description!)}
            // The starting probability is a value; any other group is a factor, an operation, except in the fork,
            // where it is a value going into Π. A value's number sits on the arrow below, never also in a corner.
            corner={isValue ? undefined : groupValue(m)}
            value={isValue}
            stacked
            inside={<Column blocks={inner} />}
            exit
            // In the fork every branch starts folded: its title and value.
            startCollapsed
            sx={{ flex: 1 }}
            toggleLabel={ctx.toggleLabel}
          />
        ),
      },
    ]
  }

  // A top-level piece as a branch of the fork: a group as one node; a lone piece of evidence as its boxes, valued by its factor.
  const branch = (m: TreeMember): Block => {
    if (typeof m !== 'string' || m === PRIOR_STEPS) {
      const b = blocks(m, true)
      return b.length === 1
        ? b[0]
        : {
            node: <Column blocks={b} />,
            out: m === PRIOR_STEPS ? f.chance(result.prior[h.id]) : undefined,
          }
    }
    // A lone piece of evidence gets the same folded, stacked node as a group, so branches line up.
    const lr = lrOver([m])
    const value = lr === undefined ? undefined : f.likelier(lr)
    const item = treeItems.find((i) => i.id === m)
    return {
      out: value,
      node: <TreeNode key={m} title={t(model.treeTitles?.[m] ?? item?.short ?? m)} stacked value inside={<Column blocks={itemBox(m)} />} exit startCollapsed sx={{ flex: 1 }} toggleLabel={ctx.toggleLabel} />,
    }
  }
  // The starting probability and every independent piece of evidence side by side, joined in one Π:
  // their order means nothing. The factor over all of it turns his starting odds into his final odds.
  const all = lrOver(flattenTree(top))
  const body: Block[] = [
    {
      node: (
        <Fork
          key="fork"
          branches={top.map(branch)}
          join={
            <TreeNode
              title={ui.forkJoin}
              // The branches' arrows land beside Π, not on it.
              arrowsBeside
              description={all !== undefined ? ui.forkJoinNote(f.likelier(all)) : undefined}
              corner={
                <Box
                  component="span"
                  sx={{
                    fontSize: '1.6rem',
                    lineHeight: 1,
                    fontFamily: 'KaTeX_Main, serif',
                  }}
                >
                  Π
                </Box>
              }
            />
          }
        />
      ),
    },
  ]

  return (
    <NestRoot>
      <Stack sx={{ alignItems: 'center', maxWidth: 900, mx: 'auto' }}>
        {/* Its own box, apart from the cards, top left: not read as part of the tree. */}
        <Legend title={ui.legendTitle} labels={ui.legend} operators={ui.operators} sx={{ alignSelf: 'flex-start', mb: 3 }} />
        <Column
          blocks={[
            ...body,
            {
              node: (
                <TreeNode
                  key="final"
                  // The result is a value, drawn like every other value.
                  value
                  body={
                    <>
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
                    </>
                  }
                />
              ),
            },
          ]}
        />
      </Stack>
    </NestRoot>
  )
}
