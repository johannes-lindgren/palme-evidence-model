import { useMemo } from 'react'
import { Box, Typography } from '@mui/material'
import { evaluateGraph } from '@repo/calc'
import { Connector, graphNode, GraphOpChip, NestRoot, NodeTree, useGraphFolds, type GraphViewContext } from '@repo/calc-view'
import { useI18n } from '../i18n'
import { DEMO, DEMO_CASES, demoGraph, demoProbabilities } from '../model/demo'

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
export default function ModelOverview() {
  const { f, ui } = useI18n()
  const o = ui.overview
  const d = o.demo
  const w = d.words
  const folds = useGraphFolds()
  const graph = useMemo(() => evaluateGraph(demoGraph('a', w)), [w])
  const all = useMemo(() => demoProbabilities(w), [w])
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
  }
  // The model: the demo graph up to Bayes' rule, every case's probability; the output card lists them all.
  const model = graphNode(graph.inputs[0], gctx)

  return (
    <Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2, maxWidth: 760 }}>
        {o.intro}
      </Typography>
      <NestRoot>
        <Box sx={{ maxWidth: 760, mx: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <NodeTree
            root={{
              key: 'inputs',
              card: {
                value: true,
                title: o.inputs,
                description: o.inputsText,
                body: (
                  <DemoTable
                    rows={[
                      [d.people, f.count(DEMO.people)],
                      [d.gunShare, f.chance(DEMO.gunShare)],
                    ]}
                  />
                ),
              },
              inputs: [],
              folds: false,
              startOpen: true,
            }}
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
    </Box>
  )
}
