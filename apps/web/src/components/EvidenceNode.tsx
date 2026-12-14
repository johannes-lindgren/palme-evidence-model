import { useState, type ReactNode } from 'react'
import type { Text } from '../i18n'
import { Box, Typography } from '@mui/material'
import { useI18n } from '../i18n'
import type { EvidenceItem, Model, Values } from '../model/types'
import { ParamSummary } from './ParamField'
import { DisplayToggle, TreeNode } from '@repo/calc-view'
import { useCalcContext } from './calcContext'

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
  /** Shared calculations: the node's inside, drawn above its inputs; the minus hides them. */
  calcs?: ReactNode
  /** The same calculation as one formula: offered by the boxes/formula switch in the corner. */
  formula?: ReactNode
  /** A value card (dark outline); its number is then listed elsewhere, e.g. in the comparison below. */
  value?: boolean
  /** The box's value, in its top left corner (shown only when counted). */
  corner?: ReactNode
  /** Shown at the bottom of the box, e.g. a note on the value. */
  factor?: ReactNode
  /** Shown under everything else. */
  footer?: ReactNode
  // Kept for callers that still pass them; editing happens in the opened evidence.
  onChange?: (id: string, x: number) => void
  onToggle?: (id: string) => void
  children?: ReactNode
}

/**
 * A piece of evidence as a node in a tree: title, description, its inputs as read-only text, and its
 * value in the corner. Clicking it opens the evidence, where the inputs can be changed. A shared
 * calculation behind it is its inside. Switched off, it stays in the tree, greyed.
 */
export default function EvidenceNode({ item, model, values, on, onOpen, title, line, inputs = item.inputs, calcs, formula, corner, value, factor, footer }: Props) {
  const [asFormula, setAsFormula] = useState(false)
  const { t, ui } = useI18n()
  const ctx = useCalcContext(model, values, onOpen)
  const dim = { opacity: on ? 1 : 0.55 }
  const shownInputs = model.inputs.filter((i) => inputs.includes(i.id))
  // Nothing under the inside: its last box's arrow leaves the node.
  const hasBody = shownInputs.length > 0 || !on || !!factor || !!footer
  return (
    <TreeNode
      onClick={onOpen && (() => onOpen(item.id))}
      label={t(item.title)}
      title={t(title ?? item.short)}
      description={<Box sx={dim}>{t(line ?? item.summary ?? item.description)}</Box>}
      corner={on ? corner : undefined}
      value={value}
      inside={
        calcs ? (
          <Box sx={dim}>
            <Box sx={{ display: asFormula && formula ? 'none' : 'block' }}>{calcs}</Box>
            {formula && <Box sx={{ display: asFormula ? 'block' : 'none' }}>{formula}</Box>}
          </Box>
        ) : undefined
      }
      actions={calcs && formula ? <DisplayToggle formula={asFormula} onChange={setAsFormula} labels={{ boxes: ui.showAsBoxes, formula: ui.showAsFormula }} /> : undefined}
      exit={!!calcs && !hasBody && !(asFormula && formula)}
      // Folded at first: the tree reads as its pieces of evidence and their values; the plus shows how each was worked out.
      startCollapsed
      toggleLabel={ctx.toggleLabel}
      body={
        hasBody && (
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
            {on && footer}
          </>
        )
      }
    />
  )
}
