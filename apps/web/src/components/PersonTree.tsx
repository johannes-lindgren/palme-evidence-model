import { Box, Stack, Typography } from '@mui/material'
import { evaluateChain, evaluateTrees, refsFrom, type Chain, type StepResult, type TreeResult } from '@repo/calc'
import { CalcTreeView, chainBlocks, Column, Connector, Fork, Legend, NestRoot, operation, TreeNode, type Block } from '@repo/calc-view'
import { useI18n, type Text } from '../i18n'
import type { Result } from '../model/bayes'
import { calcsOf, inputsOf } from '../model/terms'
import { flattenTree, PRIOR_STEPS, type Hypothesis, type Model, type TreeGroup, type TreeMember, type Values } from '../model/types'
import EvidenceNode from './EvidenceNode'
import { inputsFor, who } from './explain'
import { ParamSummary } from './ParamField'
import { ITEM_ARGUMENT } from '../data/texts'
import { useCalcContext } from './calcContext'
import SharedCalc from './SharedCalc'
import { sharedInputs } from './sharedCalcs'

/** The inputs a step reads, with those of its branches. */
const stepInputs = (s: StepResult<Text>): string[] => [...s.inputs, ...(s.branches ?? []).flatMap((b) => b.steps.flatMap(stepInputs))]

/** The fixed case every factor compares with. */
const REFERENCE = 'illegal_357_holder'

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
  const shown = model.hypotheses.find((x) => x.id === hypId)!
  // A person with more than one case (Andersson alone, Andersson hired): each case is a branch, and the tab adds them up.
  const cases = shown.suspect ? model.hypotheses.filter((x) => x.suspect === shown.suspect) : [shown]
  const personName = cases.length > 1 ? t(cases.find((x) => x.branch === 'lone')?.short ?? shown.short) : who(shown, t)
  // Every factor compares a case with one fixed reference: someone with an illegal .357. Against one fixed case the
  // factors multiply exactly and their order means nothing; each case's share then follows from all cases weighed alike.
  const ref = REFERENCE
  const refName = t(model.hypotheses.find((x) => x.id === ref)?.name ?? ref).toLowerCase()
  /** How much likelier the evidence (items) is for case g than for the reference. */
  const factorOf = (g: string, ids: string[]): number | undefined => {
    const rs = ids.map((id) => result.items.find((x) => x.id === id)).filter((r) => !!r)
    if (rs.length === 0) return undefined
    return rs.reduce((acc, r) => acc * ((r.likelihood[g] ?? 0) / (r.likelihood[ref] ?? NaN)), 1)
  }
  const allItems = result.items.map((r) => r.id)
  // Each case's weight: its starting probability times how much likelier all the evidence is for it than for the reference.
  const weights = Object.fromEntries(model.hypotheses.map((x) => [x.id, result.prior[x.id] * (factorOf(x.id, allItems) ?? 1)]))
  const totalWeight = Object.values(weights).reduce((a, b) => a + (Number.isFinite(b) ? b : 0), 0)
  const shareOf = (g: string) => weights[g] / totalWeight

  /** One case (Andersson alone): its starting probability and its evidence side by side, joined in its share of all cases. */
  const caseParts = (h: Hypothesis) => {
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

    // How much likelier a set of evidence is for him than for the reference: the items' factors multiplied.
    const lrOver = (ids: string[]): number | undefined => factorOf(h.id, ids)
    const restOver = (id: string): number => result.items.find((x) => x.id === id)?.likelihood[ref] ?? NaN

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
                <Typography variant="body2">{ui.ifReference(refName, show(restOver(id)))}</Typography>
                <Typography variant="caption" color="text.secondary" component="div">
                  {ui.referenceNote(refName)}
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
          // A factor applied to the value coming in is computed: on the arrow, clear of the card.
          between: !isValue,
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
    // The evidence: every independent piece side by side, joined in one Π (their order means nothing).
    const hasPrior = (m: TreeMember) => flattenTree(typeof m === 'string' ? [m] : m.members).includes(PRIOR_STEPS)
    const startMembers = top.filter(hasPrior)
    const evidenceMembers = top.filter((m) => !hasPrior(m))
    const all = factorOf(
      h.id,
      flattenTree(evidenceMembers).filter((id) => result.items.some((r) => r.id === id)),
    )
    const evidence: Block = {
      node: (
        <Fork
          key="evidence"
          branches={evidenceMembers.map(branch)}
          join={
            <TreeNode
              title={ui.forkJoin}
              // The branches' arrows land beside Π, not on it.
              arrowsBeside
              description={ui.forkJoinNote(refName)}
              corner={
                <Box component="span" sx={{ fontSize: '1.6rem', lineHeight: 1, fontFamily: 'KaTeX_Main, serif' }}>
                  Π
                </Box>
              }
            />
          }
        />
      ),
      // Π computes: its product goes on the arrow, clear of the card.
      out: all === undefined ? undefined : f.likelier(all),
      between: true,
    }
    const start: Block = startMembers.length === 1 ? branch(startMembers[0]) : { node: <Column blocks={startMembers.flatMap((m) => blocks(m))} />, out: f.chance(result.prior[h.id]) }
    return { start, evidence, width: Math.max(1, evidenceMembers.length) }
  }

  /**
   * The share step: the starting probability (left) and the evidence (right) side by side, joined in his share of
   * all cases. `group` are the cases counted as one row (Andersson alone and hired, when the evidence fits both alike).
   */
  const shareBlock = (group: Hypothesis[], start: Block, evidence: Block, width: number, title: string, startWidth = 1): Block => {
    const inGroup = (id: string) => group.some((x) => x.id === id)
    const F = factorOf(group[0].id, allItems)
    const rows = [
      { id: 'group', name: title, p: group.reduce((a, x) => a + result.prior[x.id], 0), F, share: group.reduce((a, x) => a + shareOf(x.id), 0), mine: true },
      ...model.hypotheses.filter((x) => !inGroup(x.id)).map((x) => ({ id: x.id, name: t(x.name), p: result.prior[x.id], F: factorOf(x.id, allItems), share: shareOf(x.id), mine: false })),
    ].sort((a, b) => b.share - a.share)
    return {
      node: (
        <Fork
          key={`share-${group[0].id}`}
          branches={[start, evidence]}
          // Each side is as wide as its branches: the evidence fork, and one start per case.
          weights={[startWidth, width]}
          join={
            <TreeNode
              title={ui.chanceItWas(title)}
              description={ui.shareNote(refName)}
              arrowsBeside
              corner={ui.shareChip}
              body={
                <Box component="table" sx={{ mx: 'auto', mt: 1, borderCollapse: 'collapse', fontSize: '0.85rem', '& td, & th': { px: 1, py: 0.25, textAlign: 'right' }, '& td:first-of-type, & th:first-of-type': { textAlign: 'left' } }}>
                  <thead>
                    <tr>
                      <Box component="th" sx={{ fontWeight: 600 }}>
                        {ui.shareCols.case}
                      </Box>
                      <Box component="th" sx={{ fontWeight: 600 }}>
                        {ui.shareCols.start}
                      </Box>
                      <Box component="th" sx={{ fontWeight: 600 }}>
                        {ui.shareCols.factor}
                      </Box>
                      <Box component="th" sx={{ fontWeight: 600 }}>
                        {ui.shareCols.share}
                      </Box>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <Box component="tr" key={row.id} sx={{ fontWeight: row.mine ? 700 : 400 }}>
                        <td>{row.name}</td>
                        <td>{f.chance(row.p)}</td>
                        <td>{row.F === undefined ? '–' : row.F === 0 ? '0' : f.factor(row.F)}</td>
                        <td>{f.chance(row.share)}</td>
                      </Box>
                    ))}
                  </tbody>
                </Box>
              }
            />
          }
        />
      ),
      out: f.chance(group.reduce((a, x) => a + result.posterior[x.id], 0)),
      between: true,
    }
  }

  const person = cases.reduce((s, x) => s + result.posterior[x.id], 0)
  const notPerson = Object.entries(result.posterior).reduce((s, [id, q]) => (cases.some((x) => x.id === id) ? s : s + q), 0)
  // When the evidence fits all his cases alike (Andersson alone or hired: same gun, same witnesses, same behaviour),
  // it is worked out once: his cases' starting probabilities are added up first, then multiplied by the evidence.
  const sameEvidence = cases.length > 1 && result.items.every((r) => cases.every((x) => Math.abs(r.likelihood[x.id] - r.likelihood[cases[0].id]) <= 1e-12 * Math.abs(r.likelihood[cases[0].id])))
  const parts = cases.map(caseParts)
  const caseStart = (x: Hypothesis, n: number): Block => ({
    node: <TreeNode key={x.id} title={ui.startOf(t(x.name))} value stacked inside={<Column blocks={[{ ...parts[n].start, out: undefined }]} />} exit startCollapsed sx={{ flex: 1 }} toggleLabel={ctx.toggleLabel} />,
    out: f.chance(result.prior[x.id]),
  })
  const sigma = (
    <Box component="span" sx={{ fontSize: '1.4rem', lineHeight: 1, fontFamily: 'KaTeX_Main, serif' }}>
      Σ
    </Box>
  )
  const body: Block =
    cases.length === 1
      ? shareBlock(cases, parts[0].start, parts[0].evidence, parts[0].width, personName)
      : sameEvidence
        ? shareBlock(
            cases,
            {
              node: <Fork key="starts" branches={cases.map(caseStart)} join={<TreeNode title={ui.startOf(personName)} description={ui.startsNote} arrowsBeside corner={sigma} />} />,
              out: f.chance(cases.reduce((a, x) => a + result.prior[x.id], 0)),
              between: true,
            },
            parts[0].evidence,
            parts[0].width,
            personName,
            // One start card per case.
            cases.length,
          )
        : {
            // Evidence that differs between his cases: each case worked out on its own, then added up.
            node: (
              <Fork
                key="cases"
                branches={cases.map((x, n) => {
                  const b = shareBlock([x], parts[n].start, parts[n].evidence, parts[n].width, t(x.name))
                  return { node: <TreeNode key={x.id} title={t(x.name)} value stacked inside={<Column blocks={[b]} />} exit startCollapsed sx={{ flex: 1 }} toggleLabel={ctx.toggleLabel} />, out: b.out }
                })}
                join={<TreeNode title={ui.chanceItWas(personName)} description={ui.sumNote} arrowsBeside corner={sigma} />}
              />
            ),
            out: f.chance(person),
            between: true,
          }
  // His cases' split: with the same evidence, in the ratio of their starting probabilities.
  const split = cases.length > 1 ? cases.map((x) => `${t(x.name)}: ${f.chance(result.posterior[x.id])}`).join(' · ') : undefined

  return (
    <NestRoot>
      <Stack sx={{ alignItems: 'center' }}>
        {/* Its own box, apart from the cards, top left: not read as part of the tree. */}
        <Legend title={ui.legendTitle} labels={ui.legend} operators={ui.operators} sx={{ alignSelf: 'flex-start', mb: 3 }} />
        {body.node}
        {/* The result on the arrow after the last operation; nothing follows it. */}
        <Connector
          label={
            <Box component="span" sx={{ fontSize: '1.3rem' }}>
              {body.out}
            </Box>
          }
          head={false}
          between
        />
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          {ui.chanceItWasNot(personName)}: <b>{f.chance(notPerson)}</b>
        </Typography>
        {split && (
          <Typography variant="body2" color="text.secondary">
            {split}
          </Typography>
        )}
      </Stack>
    </NestRoot>
  )
}
