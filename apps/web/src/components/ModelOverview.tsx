import { Fragment, useMemo, useState } from 'react'
import { Box, Link, Typography } from '@mui/material'
import { evaluateGraph } from '@repo/calc'
import { Connector, ControlsLegend, FormulaSample, graphNode, GraphOpChip, InputsSample, NestRoot, NodeTree, SwitchSample, useGraphFolds, type GraphViewContext } from '@repo/calc-view'
import { useI18n } from '../i18n'
import { TEXT_COLUMN } from '../layout'
import { DEMO, DEMO_CASES, demoGraph, demoProbabilities, type Demo, type DemoCase } from '../model/demo'
import type { Input, Values } from '../model/types'
import { EvidenceControls, EvidenceSwitchContext, ParamsEditContext, PencilSample } from './evidenceSwitch'
import ParamsCard from './ParamsCard'

type Row = [label: string, value: string]

/** A small table of labelled demo values, under a plain "Demo" line. */
function DemoTable({ rows }: { rows: Row[] }) {
  const { ui } = useI18n()
  return (
    <Box sx={{ mt: 1.5 }}>
      <Typography variant="caption" color="text.secondary" component="div" sx={{ textAlign: 'center' }}>
        {ui.overview.demo.label}
      </Typography>
      <Box
        component="table"
        sx={{ mx: 'auto', borderCollapse: 'collapse', '& td': { px: 1.5, py: 0.25, typography: 'body2' }, '& tr + tr td': { borderTop: 1, borderColor: 'divider' } }}
      >
        <tbody>
          {rows.map(([label, value]) => (
            <tr key={label}>
              <Box component="td" sx={{ textAlign: 'left' }}>
                {label}
              </Box>
              <Box component="td" sx={{ textAlign: 'right', fontWeight: 700, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                {value}
              </Box>
            </tr>
          ))}
        </tbody>
      </Box>
    </Box>
  )
}

/**
 * How the model works: one box of inputs, one arrow into the model, one arrow out to the probability of each case.
 * The model is a small made-up demo (suspects A and B, model/demo.ts), built as the same kind of graph as a
 * suspect's tree and drawn by the same boxes; it is not the real model.
 */
export default function ModelOverview({ onAllEvidence }: { /** Opens the page with every piece of evidence. */ onAllEvidence?: () => void } = {}) {
  const { f, ui } = useI18n()
  const o = ui.overview
  const d = o.demo
  const w = d.words
  const folds = useGraphFolds()
  // The demo's own numbers and switches: change them here and the boxes below are worked out again. They are kept
  // on this page only, apart from the model's scenarios.
  const [demo, setDemo] = useState<Demo>(DEMO)
  const graph = useMemo(() => evaluateGraph(demoGraph('a', w, demo)), [w, demo])
  const all = useMemo(() => demoProbabilities(w, demo), [w, demo])
  const inputs: [keyof Demo & ('people' | 'gunShare'), Input][] = [
    ['people', { id: 'demo/people', label: d.people, value: DEMO.people, status: 'guess' }],
    ['gunShare', { id: 'demo/gunShare', label: d.gunShare, value: DEMO.gunShare, status: 'guess' }],
  ]
  // A value the demo can be worked out with: A, B and at least nobody else among the people; a share above 0 and at most all.
  const valid = (key: 'people' | 'gunShare', x: number) => Number.isFinite(x) && (key === 'people' ? x >= DEMO_CASES.length - 1 : x > 0 && x <= 1)
  const paramsEdit = {
    inputs: inputs.map(([, i]) => i),
    values: Object.fromEntries(inputs.map(([key, i]) => [i.id, demo[key]])) as Values,
    onChange: (id: string, x: number) => {
      const key = inputs.find(([, i]) => i.id === id)?.[0]
      if (key && valid(key, x)) setDemo((v) => ({ ...v, [key]: x }))
    },
  }
  // The demo's evidence switches, the same switch as every piece of evidence in the model.
  const off = useMemo(() => new Set<string>(demo.off ?? []), [demo.off])
  const switches = useMemo(
    () => ({ off, switchOff: (ids: string[], to: boolean) => setDemo((x) => ({ ...x, off: DEMO_CASES.filter((k) => (ids.includes(k) ? to : x.off?.includes(k))) })) }),
    [off],
  )
  const gctx: GraphViewContext<string> = {
    label: (l) => l,
    folds,
    toggleLabel: (open) => (open ? ui.collapseNode : ui.expandNode),
    displayLabel: (formula) => (formula ? ui.showAsBoxes : ui.showAsFormula),
    formulaWhere: ui.formulaWhere,
    format: (r) => {
      if (!r.ok) return ui.errors[r.error.kind]
      const unit = r.node.unit
      if (unit === 'factor') return f.likelier(r.value)
      // Every case's probability: a list, which adds up to 100%.
      if (unit === 'probabilities') return ui.casesInAll(r.entries?.length ?? 0)
      // Counts and weights as decimals (0.999), so a weight just under 1 does not read as 1.
      if (unit === 'count' || unit === 'weight') return f.count(r.value)
      return f.chance(r.value)
    },
    passedOn: (e) => ui.passedOn[e.kind],
    chip: (op) => <GraphOpChip op={op} />,
    opName: (op) => ui.opNames[op],
    opTitle: (op) => ui.opTitles[op],
    // A piece of evidence: its on/off switch, as on a suspect's tree.
    controls: (r) => {
      const [kind, k] = r.node.id.split('/')
      return kind === 'evidence' && r.node.op ? <EvidenceControls ids={[k as DemoCase]} /> : undefined
    },
  }
  // The model: the demo graph up to Bayes' rule, every case's probability; the output card lists them all.
  const model = graphNode(graph.inputs[0], gctx)

  return (
    <Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2, ...TEXT_COLUMN }}>
        {o.intro}
      </Typography>
      {/* The whole model at a glance, in the same boxes as the demo below: parameters in, the model, the result out. */}
      <Box sx={{ mb: 3 }}>
      <NestRoot>
        <Box data-overview-simple sx={{ maxWidth: 420, mx: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          {o.simple.map(([title, description], i) => (
            <Fragment key={i}>
              {i > 0 && <Connector />}
              <NodeTree root={{ key: `simple/${i}`, card: { value: true, title, description }, inputs: [], folds: false, startOpen: true }} />
            </Fragment>
          ))}
        </Box>
      </NestRoot>
      </Box>
      {/* Bayes' rule in plain words, then a short word on trying it, the key to the controls, and the demo itself. */}
      <Box sx={{ mb: 2, ...TEXT_COLUMN }}>
        <Typography variant="h4" component="h3" sx={{ mb: 1 }}>
          {o.bayes.title}
        </Typography>
        <Typography variant="body2" sx={{ mb: 3 }}>
          {o.bayes.text}
        </Typography>
        <Typography variant="h4" component="h3" sx={{ mb: 1 }}>
          {o.use.title}
        </Typography>
        <Typography variant="body2" sx={{ mb: 2 }}>
          {o.use.text}
        </Typography>
        {/* Each control drawn as on the boxes, with what it does. */}
        <ControlsLegend
          title={o.marksTitle}
          rows={[
            { sample: <PencilSample />, text: o.marks.pencil },
            { sample: <SwitchSample labels={{ on: ui.evidenceOn, off: ui.evidenceOff }} />, text: o.marks.switch },
            { sample: <InputsSample label={ui.expandNode} />, text: o.marks.inputs },
            { sample: <FormulaSample label={ui.showAsFormula} />, text: o.marks.formula },
          ]}
        />
      </Box>
      <EvidenceSwitchContext.Provider value={switches}>
      {/* The demo's parameters, for its pencil: the same dialog as a suspect's, with the demo's own values. */}
      <ParamsEditContext value={paramsEdit}>
      <NestRoot>
        <Box sx={{ maxWidth: 760, mx: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <ParamsCard
            title={o.inputs}
            description={o.inputsText}
            ids={inputs.map(([, i]) => i.id)}
            body={
              <DemoTable
                rows={[
                  [d.people, f.count(demo.people)],
                  [d.gunShare, f.chance(demo.gunShare)],
                ]}
              />
            }
          />
          <Connector />
          <NodeTree root={model} folds={folds} />
          <Connector label={model.out} between error={model.error} />
          <NodeTree
            root={{
              key: 'output',
              card: { value: true, title: o.output, description: o.outputText, body: <DemoTable rows={DEMO_CASES.map((k) => [d[k], f.chance(all[k])])} /> },
              inputs: [],
              folds: false,
              startOpen: true,
            }}
          />
        </Box>
      </NestRoot>
      </ParamsEditContext>
      </EvidenceSwitchContext.Provider>
      {/* Last part of the model: what it takes for a piece of evidence to be counted. */}
      <Box sx={{ mt: 3, ...TEXT_COLUMN }}>
        <Typography variant="h4" component="h3" sx={{ mb: 1 }}>
          {o.evidence.title}
        </Typography>
        <Typography variant="body2">
          {o.evidence.text}
          {onAllEvidence && (
            <>
              {' '}
              <Link component="button" type="button" variant="body2" onClick={onAllEvidence} sx={{ verticalAlign: 'baseline' }}>
                {o.evidence.seeAll}
              </Link>
              .
            </>
          )}
        </Typography>
      </Box>
    </Box>
  )
}
