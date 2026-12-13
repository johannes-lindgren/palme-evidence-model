import type { ReactNode } from 'react'
import { Box, Link, Paper, Typography } from '@mui/material'
import { useI18n } from '../i18n'
import { branchTotals, type Result } from '../model/bayes'
import type { Hypothesis, Model, Values } from '../model/types'
import EvidenceNode from './EvidenceNode'
import { factorOf } from './explain'
import { Connector, NodeCard } from './TreeParts'

type Props = {
  model: Model
  result: Result
  /** Go to a suspect's own tab. */
  onPerson?: (suspect: string) => void
} & (
  | {
      /** Only the hypotheses, each with its probability before → after the evidence (the Overview). */
      hypothesesOnly: true
    }
  | {
      hypothesesOnly?: false
      values: Values
      onChange: (id: string, x: number) => void
      onToggle: (id: string) => void
      /** Open a piece of evidence (its math and sources). */
      onOpen?: (itemId: string) => void
    }
)

/** Small box: an optional name, the main number in bold, and a smaller line under it. */
function NumberBox({ top, main, sub }: { top?: ReactNode; main: ReactNode; sub?: ReactNode }) {
  return (
    <Paper variant="outlined" sx={{ px: 1, py: 0.25, textAlign: 'center', minWidth: 72 }}>
      {top && (
        <Typography variant="caption" color="text.secondary" component="div" sx={{ lineHeight: 1.4 }}>
          {top}
        </Typography>
      )}
      <Typography variant="body2" sx={{ fontWeight: 600, lineHeight: 1.4 }}>
        {main}
      </Typography>
      {sub && (
        <Typography variant="caption" color="text.secondary" component="div" sx={{ lineHeight: 1.4 }}>
          {sub}
        </Typography>
      )}
    </Paper>
  )
}

/**
 * Probability tree, top to bottom. Arrows only where it splits: question → branches → people.
 * With `hypothesesOnly`, each person shows their probability before → after the evidence and the tree
 * stops there. Otherwise each person shows their probability before the evidence, then one path runs
 * through the evidence, one arrow per step; each evidence box holds its inputs and, per person, the
 * factor it puts on their odds and their probability after it. People who start at zero are left out,
 * but their branch keeps its box.
 */
export default function OverviewTree(props: Props) {
  const { model, result, onPerson } = props
  const { t, ui, f } = useI18n()
  // One column per person still in play; an empty column for a branch with nobody in it.
  const groups = model.branches.map((b) => {
    const leaves = model.hypotheses.filter((h) => h.branch === b.id && result.prior[h.id] > 0)
    return { branch: b, columns: leaves.length > 0 ? leaves : [null] }
  })
  const columns: (Hypothesis | null)[] = groups.flatMap((g) => g.columns)
  const n = columns.length
  const priorBranch = branchTotals(model, result.prior)
  const postBranch = branchTotals(model, result.posterior)
  const grid = { display: 'grid', gridTemplateColumns: `repeat(${n}, minmax(118px, 1fr))`, columnGap: 1.5, width: '100%' }
  const column = { display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: 0 }
  const name = (h: Hypothesis) => t(h.suspect ? h.short : h.name)

  return (
    <Box sx={{ overflowX: 'auto' }}>
      <Box sx={{ minWidth: n * 130, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <NodeCard strong sx={{ maxWidth: 280, textAlign: 'center' }}>
          <Typography sx={{ fontWeight: 600 }}>{ui.whoShot}</Typography>
        </NodeCard>

        <Box sx={grid}>
          {groups.map(({ branch, columns: cs }) => (
            <Box key={branch.id} sx={{ ...column, gridColumn: `span ${cs.length}` }}>
              <Connector />
              <NodeCard sx={{ textAlign: 'center' }}>
                <Typography sx={{ fontWeight: 600 }}>{t(branch.name)}</Typography>
              </NodeCard>
              <Connector />
              <NumberBox main={`${f.chance(priorBranch[branch.id])} → ${f.chance(postBranch[branch.id])}`} />
            </Box>
          ))}
        </Box>

        <Box sx={grid}>
          {columns.map((h, i) => (
            <Box key={h?.id ?? i} sx={column}>
              {h && (
                <>
                  <Connector />
                  <NodeCard sx={{ textAlign: 'center', minHeight: 60, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    {h.suspect && onPerson ? (
                      <Link component="button" variant="body2" underline="hover" onClick={() => onPerson(h.suspect!)} sx={{ fontWeight: 600 }}>
                        {name(h)}
                      </Link>
                    ) : (
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {name(h)}
                      </Typography>
                    )}
                  </NodeCard>
                  <Connector />
                  {props.hypothesesOnly ? (
                    <NumberBox top={`${f.chance(result.prior[h.id])} →`} main={f.chance(result.posterior[h.id])} />
                  ) : (
                    <NumberBox main={f.chance(result.prior[h.id])} />
                  )}
                </>
              )}
            </Box>
          ))}
        </Box>

        {!props.hypothesesOnly && <EvidenceChain {...props} columns={columns} grid={grid} column={column} name={name} />}
      </Box>
    </Box>
  )
}

/** The evidence, one box per step, each with every person's factor and probability after it, lined up with their column. */
function EvidenceChain({
  model,
  result,
  values,
  onChange,
  onToggle,
  onOpen,
  columns,
  grid,
  column,
  name,
}: Extract<Props, { hypothesesOnly?: false }> & { columns: (Hypothesis | null)[]; grid: object; column: object; name: (h: Hypothesis) => string }) {
  const { f } = useI18n()
  return (
    <>
        {/* From here on there is one path: each piece of evidence in turn, with every person's numbers inside its box. */}
        {model.items
          .filter((i) => i.set === 'A' && i.breakdown)
          .map((item) => {
            const r = result.items.find((x) => x.id === item.id)
            return (
              <Box key={item.id} sx={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <Connector />
                <EvidenceNode
                  item={item}
                  model={model}
                  values={values}
                  onChange={onChange}
                  on={!!r}
                  onToggle={onToggle}
                  onOpen={onOpen}
                  footer={
                    r && (
                      // Same columns as the people above; the negative margin undoes the box's padding so they line up.
                      <Box sx={{ ...grid, width: 'auto', mx: '-17px', mt: 1.5, pt: 1.5, borderTop: 1, borderColor: 'divider' }}>
                        {columns.map((h, i) => (
                          <Box key={h?.id ?? i} sx={column}>
                            {h && <NumberBox top={name(h)} main={factorOf(r, h.id, f)} sub={f.chance(r.after[h.id])} />}
                          </Box>
                        ))}
                      </Box>
                    )
                  }
                />
              </Box>
            )
          })}
    </>
  )
}
