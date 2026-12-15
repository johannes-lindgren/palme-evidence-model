import { createContext, useContext, useState, type ReactNode } from 'react'
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Divider, Stack } from '@mui/material'
import { totalOf } from '@repo/calc'
import { offKey } from '@repo/calc'
import { OnOffToggle } from '@repo/calc-view'
import { useI18n } from '../i18n'
import EditButton from './EditButton'
import type { Input, Values } from '../model/types'
import { ParamRow } from './ParamField'

/** Which evidence is switched off, and how to switch it: the scenario's, the same for every view. */
export const EvidenceSwitchContext = createContext<{ off: ReadonlySet<string>; switchOff: (ids: string[], off: boolean) => void; open?: (id: string) => void } | undefined>(undefined)

/**
 * The on/off switch of one or more pieces of evidence. Every box that stands for evidence gets this one, in a
 * suspect's tree and in a calculation alike, so they all switch the same setting. Off, it stays in sight.
 */
export function EvidenceSwitch({ ids, plain }: { ids: string[]; plain?: boolean }) {
  const { ui } = useI18n()
  const s = useContext(EvidenceSwitchContext)
  if (!s || ids.length === 0) return null
  const off = ids.every((id) => s.off.has(id))
  return (
    <Box className={off ? 'stays' : undefined} sx={{ display: 'flex' }}>
      <OnOffToggle on={!off} onChange={(on) => s.switchOff(ids, !on)} labels={plain ? { on: ui.switchOn, off: ui.switchOff } : { on: ui.evidenceOn, off: ui.evidenceOff }} />
    </Box>
  )
}

/** The values with the switched-off evidence marked, for calculations with evidence steps (see offKey). */
export const withOff = (values: Values, off: ReadonlySet<string>): Values => ({ ...values, ...Object.fromEntries([...off].map((id) => [offKey(id), 1])) }) as Values

/**
 * The controls of a box that stands for evidence: its on/off switch, then the pencil that opens it. Every view gives
 * them to its box, which puts them in its top left corner. open: the piece the pencil opens (default: the only one).
 */
export function EvidenceControls({ ids, open = ids.length === 1 ? ids[0] : undefined }: { ids: string[]; open?: string }) {
  const { ui } = useI18n()
  const s = useContext(EvidenceSwitchContext)
  return (
    <Box className="node-actions" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
      {ids.length > 0 && <EvidenceSwitch ids={ids} />}
      {s?.open && open && <EditButton label={ui.editEvidence} onClick={() => s.open!(open)} />}
    </Box>
  )
}

/**
 * The controls of a box that is not evidence: its switch, then the pencil for the parameters it depends on.
 * It has a switch when the operator it goes into has an identity (switchId: what switches it off). Either may be missing.
 */
export function BoxControls({ switchId, params, title }: { switchId?: string; params: string[]; title: string }) {
  if (!switchId && params.length === 0) return null
  return (
    <Box className="node-actions" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
      {switchId && <EvidenceSwitch ids={[switchId]} plain />}
      {params.length > 0 && <EditParams ids={params} title={title} />}
    </Box>
  )
}

/** The parameters, their values and how to change one: the scenario's, for every pencil that opens parameters. */
export const ParamsEditContext = createContext<{ inputs: Input[]; values: Values; onChange: (id: string, x: number) => void; scenario?: ReactNode } | undefined>(undefined)

/**
 * The pencil of a box that is not evidence: it opens the parameters the box depends on (found by walking its
 * calculation, through every calculation it uses), and only those, to edit. With `scenario`, the scenario picker
 * comes first: it sets every value below.
 */
export function EditParams({ ids, title, scenario }: { ids: string[]; title: string; scenario?: ReactNode }) {
  const { ui } = useI18n()
  const p = useContext(ParamsEditContext)
  const [open, setOpen] = useState(false)
  if (!p) return null
  // The n of a share counted as x of n is edited with its share.
  const wanted = new Set(ids)
  const inputs = p.inputs.filter((i) => wanted.has(i.id) || (i.total !== undefined && wanted.has(totalOf(i.id))))
  if (inputs.length === 0) return null
  return (
    <Box className="node-actions" sx={{ display: 'flex' }}>
      <EditButton label={ui.editParams} onClick={() => setOpen(true)} />
      <Dialog open={open} onClose={() => setOpen(false)} onClick={(e) => e.stopPropagation()} maxWidth="md" fullWidth scroll="paper">
        <DialogTitle>{title}</DialogTitle>
        <DialogContent dividers>
          {scenario && (
            <>
              <Box sx={{ display: 'flex', justifyContent: 'center', pb: 0.5 }}>{scenario}</Box>
              <Divider sx={{ my: 1.5 }} />
            </>
          )}
          <Stack spacing={0.75} data-params-list>
            {inputs.map((i) => (
              <ParamRow key={i.id} input={i} value={p.values[i.id]} onChange={(x) => p.onChange(i.id, x)} values={p.values} onSet={p.onChange} />
            ))}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>{ui.close}</Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}

/** The pencil as drawn on every box that stands for evidence, for the key to the controls (a picture: it does nothing). */
export function PencilSample() {
  const { ui } = useI18n()
  return <EditButton label={ui.editEvidence} onClick={() => {}} />
}
