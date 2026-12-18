import { useState, type ReactNode } from 'react'
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Paper, SvgIcon, Typography } from '@mui/material'
import { BADGE_OVERLAP, OperationChip } from './node'
import { InlineField, ValueBadge } from './parts'
import { Tex } from './Formula'

/** One row: a small sample of the style in a fixed column, on its left edge, then what it means. */
function Entry({ sample, text, wide }: { sample: ReactNode; text: ReactNode; wide?: boolean }) {
  return (
    <Box component="li" sx={{ display: 'flex', alignItems: 'center', gap: 1.25, py: 0.5 }}>
      {/* Samples line up on the left (Johannes, 18 Dec 2026); a badge's room at its sides, kept in a tree, is not
          needed here. */}
      <Box sx={{ width: wide ? 64 : 44, flexShrink: 0, display: 'flex', justifyContent: 'flex-start', alignItems: 'center', minHeight: 28, '& [data-value-badge]': { mx: 0 } }}>
        {sample}
      </Box>
      <Typography variant={wide ? 'body2' : 'caption'} color="text.secondary" sx={{ lineHeight: 1.3 }}>
        {text}
      </Typography>
    </Box>
  )
}

/** Text with maths between dollar signs: "A value $y$". */
function MathText({ text }: { text: ReactNode }) {
  if (typeof text !== 'string') return <>{text}</>
  return <>{text.split('$').map((part, n) => (n % 2 === 1 ? <Tex key={n} latex={part} /> : part))}</>
}

/** One operator for the full list: its sign as drawn on a chip, what it computes from the incoming x, and a word or two. */
export interface OperatorInfo {
  /** As drawn on the chip; maths between dollar signs ("$x / \lVert x \rVert_1$"). */
  sign: string
  tex: string
  text?: string
}

/**
 * How to read a tree, in its own small box: a value (a badge, or a card with a dark outline) and an
 * operation f applied to the value x coming in (a chip on a card's top edge). A button lists every
 * operator with its formula. (Card backgrounds only alternate with depth, so they say nothing.)
 */
export function Legend({
  title,
  labels,
  operators,
  sx,
}: {
  title: ReactNode
  labels: { value: ReactNode; input?: ReactNode; operation: ReactNode; allOperators: ReactNode; close: ReactNode }
  /** Every operator a tree can use, listed in a dialog. */
  operators?: OperatorInfo[]
  sx?: object
}) {
  const [open, setOpen] = useState(false)
  return (
    // Marked for checks over a whole view: the key to the boxes, not a box of the calculation.
    <Paper component="aside" variant="outlined" data-calc-legend sx={{ px: 1.5, py: 1, ...sx }}>
      <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.25 }}>
        {title}
      </Typography>
      <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
        <Entry
          sample={
            <Box sx={{ mt: `${BADGE_OVERLAP}px` }}>
              <ValueBadge label="y" />
            </Box>
          }
          text={<MathText text={labels.value} />}
        />
        {labels.input && (
          <Entry
            sample={
              // The same badge and field as in the tree, only not to be used here.
              <Box inert sx={{ mt: `${BADGE_OVERLAP}px` }}>
                <ValueBadge editable label={<InlineField value="y" readOnly tabIndex={-1} aria-hidden />} />
              </Box>
            }
            text={<MathText text={labels.input} />}
          />
        )}
        <Entry sample={<OperationChip sx={{ fontSize: '0.9rem' }}><Tex latex="f" /></OperationChip>} text={<MathText text={labels.operation} />} />
      </Box>
      {operators && operators.length > 0 && (
        <>
          <Button
            size="small"
            variant="outlined"
            onClick={() => setOpen(true)}
            // A list icon: it opens the list of every operator.
            startIcon={
              <SvgIcon fontSize="small">
                <path d="M3 13h2v-2H3zm0 4h2v-2H3zm0-8h2V7H3zm4 4h14v-2H7zm0 4h14v-2H7zM7 7v2h14V7z" />
              </SvgIcon>
            }
            sx={{ mt: 1, textTransform: 'none' }}
          >
            {labels.allOperators}
          </Button>
          <Dialog open={open} onClose={() => setOpen(false)} maxWidth="xs" fullWidth>
            <DialogTitle>{labels.allOperators}</DialogTitle>
            <DialogContent>
              <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
                {operators.map((o, n) => (
                  <Entry
                    key={n}
                    wide
                    sample={<OperationChip sx={{ fontSize: '0.9rem' }}><MathText text={o.sign} /></OperationChip>}
                    text={
                      <>
                        <Box component="span" sx={{ color: 'text.primary' }}>
                          <Tex latex={o.tex} />
                        </Box>
                        {o.text && <> &nbsp;{o.text}</>}
                      </>
                    }
                  />
                ))}
              </Box>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setOpen(false)}>{labels.close}</Button>
            </DialogActions>
          </Dialog>
        </>
      )}
    </Paper>
  )
}
