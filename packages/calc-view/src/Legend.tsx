import { useState, type ReactNode } from 'react'
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Paper, Typography } from '@mui/material'
import { OperationChip } from './node'
import { ValueBadge } from './parts'

/** Every operation a chip can show, with a sample of how it looks. */
const OPERATIONS = [
  { key: 'times', chip: '× 2' },
  { key: 'divide', chip: '÷ 2' },
  { key: 'plus', chip: '+ 2' },
  { key: 'minus', chip: '− 2' },
  { key: 'min', chip: 'min 2' },
  { key: 'max', chip: 'max 2' },
  { key: 'reciprocal', chip: '1 ÷' },
  { key: 'square', chip: 'x²' },
  { key: 'sqrt', chip: '√' },
  { key: 'product', chip: 'Π', serif: true },
] as const

export type OperationKey = (typeof OPERATIONS)[number]['key']

/** One row: a small sample of the style in a fixed column, then what it means. */
function Entry({ sample, text, wide }: { sample: ReactNode; text: ReactNode; wide?: boolean }) {
  return (
    <Box component="li" sx={{ display: 'flex', alignItems: 'center', gap: 1.25, py: 0.5 }}>
      <Box sx={{ width: wide ? 64 : 44, flexShrink: 0, display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 28 }}>{sample}</Box>
      <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.3 }}>
        {text}
      </Typography>
    </Box>
  )
}

const list = { listStyle: 'none', m: 0, p: 0, '& > li + li': { borderTop: 1, borderColor: 'divider' } }

/**
 * How to read a tree, in its own small box, one style per row: a card with a dark outline is a value;
 * a badge on a card's bottom edge is the value it gives, a chip on its top edge what it does to the
 * value coming in. (Card backgrounds only alternate with depth, so they say nothing.) A button under
 * it lists every operation in a dialog.
 */
export function Legend({
  title,
  labels,
  sx,
}: {
  title: ReactNode
  labels: {
    valueCard: ReactNode
    badge: ReactNode
    operation: ReactNode
    allOperations: ReactNode
    operationsTitle: ReactNode
    close: ReactNode
    operations: Record<OperationKey, ReactNode>
  }
  sx?: object
}) {
  const [open, setOpen] = useState(false)
  const card = { width: 26, height: 18, borderRadius: 0.75, border: 1 }
  return (
    <Paper component="aside" variant="outlined" sx={{ px: 1.5, py: 1, ...sx }}>
      <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.25 }}>
        {title}
      </Typography>
      <Box component="ul" sx={list}>
        <Entry sample={<Box sx={{ ...card, bgcolor: 'background.paper', borderColor: 'text.secondary' }} />} text={labels.valueCard} />
        <Entry
          sample={
            <Box sx={{ mt: '13px' }}>
              <ValueBadge label="12" />
            </Box>
          }
          text={labels.badge}
        />
        <Entry sample={<OperationChip sx={{ fontSize: '0.9rem' }}>× 2</OperationChip>} text={labels.operation} />
      </Box>
      <Button size="small" onClick={() => setOpen(true)} sx={{ mt: 0.5, px: 0.5, minWidth: 0, textTransform: 'none' }}>
        {labels.allOperations}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>{labels.operationsTitle}</DialogTitle>
        <DialogContent>
          <Box component="ul" sx={list}>
            {OPERATIONS.map((o) => (
              <Entry
                key={o.key}
                wide
                sample={<OperationChip sx={{ fontSize: '0.9rem', ...('serif' in o && { fontFamily: 'KaTeX_Main, serif' }) }}>{o.chip}</OperationChip>}
                text={labels.operations[o.key]}
              />
            ))}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>{labels.close}</Button>
        </DialogActions>
      </Dialog>
    </Paper>
  )
}
