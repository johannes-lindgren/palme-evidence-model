import { useState, type ComponentProps, type ReactNode } from 'react'
import { DisplayToggle, TreeNode } from '@repo/calc-view'
import { useI18n } from '../i18n'

/**
 * A card that unfolds into its calculation, as boxes or as one formula, switched in its top right corner
 * like every other card that unfolds. Both stay mounted, so switching back finds the boxes as they were left.
 */
export default function SwitchNode({ formula, startFormula, inside, exit, switches, ...props }: ComponentProps<typeof TreeNode> & { formula: ReactNode; startFormula?: boolean; inside: ReactNode; /** More switches before the boxes/formula one (e.g. on/off). */ switches?: ReactNode }) {
  const { ui } = useI18n()
  const [shown, setShown] = useState(!!startFormula)
  return (
    <TreeNode
      {...props}
      exit={exit && !shown}
      actions={
        <>
          {switches}
          <DisplayToggle formula={shown} onChange={setShown} labels={{ boxes: ui.showAsBoxes, formula: ui.showAsFormula }} />
        </>
      }
      inside={
        <>
          <div style={{ display: shown ? 'none' : 'block' }}>{inside}</div>
          <div style={{ display: shown ? 'block' : 'none' }}>{formula}</div>
        </>
      }
    />
  )
}
