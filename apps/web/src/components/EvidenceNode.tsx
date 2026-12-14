import type { ReactNode } from 'react'
import type { Text, useI18n } from '../i18n'
import { Box, Typography } from '@mui/material'
import type { EvidenceItem, Model, Values } from '../model/types'
import { ParamSummary } from './ParamField'
import type { CardProps } from '@repo/calc-view'

interface Props {
  item: EvidenceItem
  model: Model
  values: Values
  /** Whether the item is counted in the result. */
  on: boolean
  /** Open the evidence: its model, editable inputs, math and sources. */
  onOpen?: (itemId: string) => void
  /** The box title. Missing: the item's short title. */
  title?: Text
  /** One sentence: what this evidence means for the suspect. Falls back to the item's summary. */
  line?: Text
  /** The inputs to show. Missing: all of the item's inputs. */
  inputs?: string[]
  /** Shown at the bottom of the box, e.g. a note on the value. */
  factor?: ReactNode
  t: ReturnType<typeof useI18n>['t']
  ui: ReturnType<typeof useI18n>['ui']
}

/**
 * A piece of evidence as a card in a tree: title, description, its inputs as read-only text. Clicking it opens the
 * evidence, where the inputs can be changed. How it was worked out is drawn above it by the one drawing (its inputs).
 * Switched off, it stays in the tree, greyed.
 */
export function evidenceCard({ item, model, values, on, onOpen, title, line, inputs = item.inputs, factor, t, ui }: Props): CardProps {
  const dim = { opacity: on ? 1 : 0.55 }
  const shownInputs = model.inputs.filter((i) => inputs.includes(i.id))
  const hasBody = shownInputs.length > 0 || !on || !!factor
  return {
    onClick: onOpen && (() => onOpen(item.id)),
    label: t(item.title),
    title: t(title ?? item.short),
    description: <Box sx={dim}>{t(line ?? item.summary ?? item.description)}</Box>,
    // A likelihood is a value: no corner (a chip there would read as an operation on the comparison below, which lists it).
    value: true,
    body: hasBody && (
      <>
        <Box sx={dim}>
          <ParamSummary inputs={shownInputs} values={values} />
        </Box>
        {on ? (
          factor && <Box sx={{ mt: 0.75 }}>{factor}</Box>
        ) : (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
            {ui.notCounted}
          </Typography>
        )}
      </>
    ),
  }
}
