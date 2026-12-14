import { useState, type ReactNode } from 'react'
import { Box, Button, Collapse, Link, Stack, Tooltip, Typography } from '@mui/material'
import { useI18n } from '../i18n'
import type { Format } from '@repo/format'
import { inputIds, valueOf, type Term } from '../model/terms'
import type { Input } from '../model/types'
import { StatusLabel } from './ParamField'

export { Connector, NodeCard } from '@repo/calc-view'

/** An evidence title in a tree box; clicking it opens the evidence with its math and sources. */
export function ItemTitle({ title, onClick, right }: { title: string; onClick?: () => void; right?: ReactNode }) {
  return (
    <Stack direction="row" spacing={2} sx={{ alignItems: 'baseline' }}>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        {onClick ? (
          <Link component="button" underline="hover" color="inherit" onClick={onClick} sx={{ fontWeight: 600, fontSize: '1rem', textAlign: 'left' }}>
            {title}
          </Link>
        ) : (
          <Typography sx={{ fontWeight: 600 }}>{title}</Typography>
        )}
      </Box>
      {right}
    </Stack>
  )
}

export function StatusChip({ input }: { input: Input }) {
  const { t } = useI18n()
  return (
    <Tooltip title={[t(input.label), t(input.source)].filter(Boolean).join(' — ')}>
      <span>
        <StatusLabel input={input} />
      </span>
    </Tooltip>
  )
}

function show(f: Format, v: number, density?: boolean) {
  return density ? f.num(v) : f.frac(v)
}

/** The breakdown written as one formula: and = ×, or = +, rest = 1 − (…). */
function formula(f: Format, t: Term, density?: boolean): string {
  if (t.kind === 'leaf') return show(f, t.value, density)
  const parts = t.terms.map((x) => {
    const s = formula(f, x, density)
    return t.kind === 'and' && x.kind !== 'leaf' && x.kind !== 'and' ? `(${s})` : s
  })
  if (t.kind === 'and') return parts.join(' × ')
  if (t.kind === 'or') return parts.join(' + ')
  return `1 − (${parts.join(' + ')})`
}

function leavesOf(t: Term): Extract<Term, { kind: 'leaf' }>[] {
  return t.kind === 'leaf' ? [t] : t.terms.flatMap(leavesOf)
}

/** "Show the math" toggle: the formula on one line, then each number with what it is and its label. */
export function FormulaDetails({ term, inputs, density }: { term: Term; inputs: Input[]; density?: boolean }) {
  const { t, ui, f } = useI18n()
  const [open, setOpen] = useState(false)
  const seen = new Set<string>()
  const leaves = leavesOf(term).filter((l) => {
    const key = `${t(l.label)}|${l.value}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
  return (
    <Box>
      <Button size="small" onClick={() => setOpen((o) => !o)} sx={{ px: 0, minWidth: 0, textTransform: 'none' }}>
        {open ? ui.hideMath : ui.showMath}
      </Button>
      <Collapse in={open} unmountOnExit>
        <Typography variant="body2" sx={{ fontFamily: 'monospace', my: 0.5 }}>
          {formula(f, term, density)} = {show(f, valueOf(term), density)}
        </Typography>
        <Stack spacing={0.5}>
          {leaves.map((l, i) => (
            <Stack key={i} direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
              <Typography variant="body2" sx={{ fontFamily: 'monospace', minWidth: 80 }}>
                {show(f, l.value, density)}
              </Typography>
              <Typography variant="body2">{t(l.label)}</Typography>
              {inputIds(l)
                .map((id) => inputs.find((x) => x.id === id))
                .filter((x): x is Input => !!x)
                .map((x) => (
                  <StatusChip key={x.id} input={x} />
                ))}
            </Stack>
          ))}
        </Stack>
      </Collapse>
    </Box>
  )
}
