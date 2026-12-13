import type { ReactNode } from 'react'
import { Box, Paper, Typography } from '@mui/material'
import { OperationChip } from './node'
import { ValueBadge } from './parts'

/** One row: a small sample of the style in a fixed column, then what it means. */
function Entry({ sample, text }: { sample: ReactNode; text: ReactNode }) {
  return (
    <Box component="li" sx={{ display: 'flex', alignItems: 'center', gap: 1.25, py: 0.5 }}>
      <Box sx={{ width: 44, flexShrink: 0, display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 28 }}>{sample}</Box>
      <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.3 }}>
        {text}
      </Typography>
    </Box>
  )
}

/**
 * How to read a tree, in its own small box, one style per row: a card with a dark outline is a value;
 * a badge on a card's bottom edge is the value it gives, a chip on its top edge what it does to the
 * value coming in. (Card backgrounds only alternate with depth, so they say nothing.)
 */
export function Legend({
  title,
  labels,
  sx,
}: {
  title: ReactNode
  labels: { valueCard: ReactNode; badge: ReactNode; operation: ReactNode; product?: ReactNode }
  sx?: object
}) {
  const card = { width: 26, height: 18, borderRadius: 0.75, border: 1 }
  return (
    <Paper component="aside" variant="outlined" sx={{ px: 1.5, py: 1, ...sx }}>
      <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.25 }}>
        {title}
      </Typography>
      <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, '& > li + li': { borderTop: 1, borderColor: 'divider' } }}>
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
        {labels.product && <Entry sample={<OperationChip sx={{ fontSize: '0.9rem', fontFamily: 'KaTeX_Main, serif' }}>Π</OperationChip>} text={labels.product} />}
      </Box>
    </Paper>
  )
}
