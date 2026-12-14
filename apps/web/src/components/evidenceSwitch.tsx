import { createContext, useContext } from 'react'
import { Box } from '@mui/material'
import { offKey } from '@repo/calc'
import { OnOffToggle } from '@repo/calc-view'
import { useI18n } from '../i18n'
import EditButton from './EditButton'
import type { Values } from '../model/types'

/** Which evidence is switched off, and how to switch it: the scenario's, the same for every view. */
export const EvidenceSwitchContext = createContext<{ off: ReadonlySet<string>; switchOff: (ids: string[], off: boolean) => void; open?: (id: string) => void } | undefined>(undefined)

/**
 * The on/off switch of one or more pieces of evidence. Every box that stands for evidence gets this one, in a
 * suspect's tree and in a calculation alike, so they all switch the same setting. Off, it stays in sight.
 */
export function EvidenceSwitch({ ids }: { ids: string[] }) {
  const { ui } = useI18n()
  const s = useContext(EvidenceSwitchContext)
  if (!s || ids.length === 0) return null
  const off = ids.every((id) => s.off.has(id))
  return (
    <Box className={off ? 'stays' : undefined} sx={{ display: 'flex' }}>
      <OnOffToggle on={!off} onChange={(on) => s.switchOff(ids, !on)} labels={{ on: ui.evidenceOn, off: ui.evidenceOff }} />
    </Box>
  )
}

/** The values with the switched-off evidence marked, for calculations with evidence steps (see offKey). */
export const withOff = (values: Values, off: ReadonlySet<string>): Values => ({ ...values, ...Object.fromEntries([...off].map((id) => [offKey(id), 1])) }) as Values

/** A box that stands for evidence: the pencil that opens it (one piece) and its switch, together in the box's top left. */
export function EvidenceControls({ ids }: { ids: string[] }) {
  const { ui } = useI18n()
  const s = useContext(EvidenceSwitchContext)
  return (
    <Box className="node-actions" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
      {s?.open && ids.length === 1 && <EditButton label={ui.editEvidence} onClick={() => s.open!(ids[0])} />}
      <EvidenceSwitch ids={ids} />
    </Box>
  )
}
