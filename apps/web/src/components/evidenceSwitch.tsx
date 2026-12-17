import { createContext, useContext, useState, type ReactNode } from 'react'
import { Box, Button, Dialog, DialogActions, DialogContent, Stack, Typography } from '@mui/material'
import { totalOf } from '@repo/calc'
import { offKey } from '@repo/calc'
import { OnOffToggle, OpenedCard, useCardNode, useOpenedCard } from '@repo/calc-view'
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
 * The controls of a box that is not evidence: its switch, then the pencil that opens the box itself.
 * It has a switch when the operator it goes into has an identity (switchId: what switches it off), and a pencil when
 * it depends on a parameter at all (params: its own and those of the boxes that go into it). Either may be missing.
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
 * The pencil of a box that is not evidence: it opens the box itself, the same card drawn by the same drawing, with
 * its formula, and under it the parameters that are the box's own (the node's `params`: those written in it, not
 * those of the boxes that go into it) to change. `ids`: every parameter the box depends on; with none there is
 * nothing to open, and no pencil. With `scenario`, the scenario picker comes before the parameters: it sets every
 * value below.
 */
export function EditParams({ ids, title, scenario }: { ids: string[]; title: string; scenario?: ReactNode }) {
  const { ui } = useI18n()
  const p = useContext(ParamsEditContext)
  const node = useCardNode()
  const opened = useOpenedCard()
  const [open, setOpen] = useState(false)
  if (!p) return null
  // The parameters among these ids, in the ids' order (a card's: as its formula reads them). The n of a share counted
  // as x of n is edited with its share.
  const fields = (wanted: string[]) => {
    const at = (i: Input) => (wanted.includes(i.id) ? wanted.indexOf(i.id) : i.total !== undefined ? wanted.indexOf(totalOf(i.id)) : -1)
    return p.inputs.filter((i) => at(i) >= 0).sort((a, b) => at(a) - at(b))
  }
  if (fields(ids).length === 0) return null
  // The card is already opened on its own: its pencil has nothing more to open.
  if (node && opened?.key === node.key) return null
  // On a card, the parameters that are its own; the pencil on its own (no card around it) opens those it was given.
  const own = fields(node ? (node.params ?? []) : ids)
  const close = () => setOpen(false)
  return (
    <Box className="node-actions" sx={{ display: 'flex' }}>
      <EditButton label={ui.editParams} onClick={() => setOpen(true)} />
      <Dialog open={open} onClose={close} onClick={(e) => e.stopPropagation()} maxWidth="md" fullWidth scroll="paper" aria-label={title}>
        <DialogContent>
          <Stack spacing={2}>
            {/* The card itself: its title, text, formula and switches, and its inputs one click away. */}
            {node && <OpenedCard node={node} onClose={close} />}
            {scenario && <Box sx={{ display: 'flex', justifyContent: 'center' }}>{scenario}</Box>}
            {own.length > 0 ? (
              <Box>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 0.75 }}>
                  {ui.numbersYouCanChange}
                </Typography>
                <Stack spacing={0.75} data-params-list>
                  {own.map((i) => (
                    <ParamRow key={i.id} input={i} value={p.values[i.id]} onChange={(x) => p.onChange(i.id, x)} values={p.values} onSet={p.onChange} />
                  ))}
                </Stack>
              </Box>
            ) : (
              <Typography variant="body2" color="text.secondary" data-no-own-params>
                {ui.noOwnNumbers}
              </Typography>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={close}>{ui.close}</Button>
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
