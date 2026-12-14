import { Box, Typography } from '@mui/material'
import { Connector, Fork, NestRoot, Tex, TreeNode } from '@repo/calc-view'
import { useI18n } from '../i18n'

// The demo's two inputs. Everything else in the demo is computed from these.
const DEMO_PEOPLE = 1000
const DEMO_GUN_SHARE = 1 / 100

type Row = [label: string, value: string]

/** A small table of labelled demo values, under a plain "Demo" line. */
function DemoTable({ lead, rows }: { lead?: string; rows: Row[] }) {
  const { ui } = useI18n()
  return (
    <Box sx={{ mt: 1.5 }}>
      <Typography variant="caption" color="text.secondary" component="div" sx={{ textAlign: 'center' }}>
        {ui.overview.demo.label}
        {lead ? `: ${lead}` : ''}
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
 * How the model works, as a schematic in the trees' own style: one box of inputs, one arrow into the model
 * (starting probability and evidence, joined by Bayes' rule), one arrow out to the probability of each case.
 * The boxes hold a small made-up demo (suspects A and B), computed here from two demo inputs; it is not the model.
 */
export default function ModelOverview() {
  const { f, ui } = useI18n()
  const o = ui.overview
  const d = o.demo
  const card = { flex: 1 }

  // Starting probability: A and B are one person each among everyone who could have done it.
  const startOne = 1 / DEMO_PEOPLE
  const start = { a: startOne, b: startOne, others: 1 - 2 * startOne }
  // Evidence: the killer had that kind of gun. Certain if it was A, who owns one; otherwise as common as in everyone.
  const evidence = { a: 1, b: DEMO_GUN_SHARE, others: DEMO_GUN_SHARE }
  // Bayes' rule: start times evidence, scaled so the cases add up to 100%.
  const keys = ['a', 'b', 'others'] as const
  const total = keys.reduce((sum, k) => sum + start[k] * evidence[k], 0)
  // "1 in 100" rather than "1%" for the small ones, the way the rest of the page writes them.
  const chance = (p: number) => (p > 0 && p <= 0.01 ? ui.doubt.oneIn(f.times(1 / p)) : f.chance(p))
  const rows = (pick: (k: (typeof keys)[number]) => number): Row[] => keys.map((k) => [d[k], chance(pick(k))])

  return (
    <Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2, maxWidth: 760 }}>
        {o.intro}
      </Typography>
      <NestRoot>
        <Box sx={{ maxWidth: 760, mx: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <TreeNode
            value
            title={o.inputs}
            description={o.inputsText}
            body={
              <DemoTable
                rows={[
                  [d.people, f.times(DEMO_PEOPLE)],
                  [d.gunShare, chance(DEMO_GUN_SHARE)],
                ]}
              />
            }
          />
          <Connector />
          <TreeNode
            exit
            title={o.model}
            description={o.modelText}
            inside={
              <Fork
                branches={[
                  { node: <TreeNode value title={o.start} description={o.startText} body={<DemoTable rows={rows((k) => start[k])} />} sx={card} /> },
                  { node: <TreeNode value title={o.evidence} description={o.evidenceText} body={<DemoTable lead={d.evidence} rows={rows((k) => evidence[k])} />} sx={card} /> },
                ]}
                join={<TreeNode arrowsBeside corner={<Box component="span" sx={{ fontSize: '1.1rem', lineHeight: 1 }}><Tex latex={ui.shareChip} /></Box>} title={o.result} description={o.resultText} />}
              />
            }
          />
          <Connector />
          <TreeNode value title={o.output} description={o.outputText} body={<DemoTable rows={rows((k) => (start[k] * evidence[k]) / total)} />} />
        </Box>
      </NestRoot>
    </Box>
  )
}
