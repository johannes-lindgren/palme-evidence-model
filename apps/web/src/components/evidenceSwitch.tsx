import { createContext, useContext, useState, type ReactNode } from 'react'
import { Box, Button, Dialog, DialogActions, DialogContent, Stack, Typography } from '@mui/material'
import { totalOf } from '@repo/calc'
import { offKey } from '@repo/calc'
import { OnOffToggle, OpenedCard, PencilIcon, paramGroups, useCardNode, useOpenedCard, type CardControls, type ParamGroup } from '@repo/calc-view'
import { useI18n } from '../i18n'
import EditButton from './EditButton'
import type { Input, Values } from '../model/types'
import { ParamRows } from './ParamField'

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

/** The pencil of a piece of evidence: it opens the evidence (what it is, its model, inputs, maths and sources). */
function EvidencePencil({ id }: { id: string }) {
  const { ui } = useI18n()
  const s = useContext(EvidenceSwitchContext)
  return s?.open ? <EditButton label={ui.editEvidence} onClick={() => s.open!(id)} /> : null
}

/**
 * The controls of a box that stands for evidence: its on/off switch, and the pencil that opens it. Every view gives
 * them to its box, which places them (the switch top left, the pencil top right). open: the piece the pencil opens
 * (default: the only one).
 */
export function evidenceControls(ids: string[], open: string | undefined = ids.length === 1 ? ids[0] : undefined): CardControls {
  return { leading: ids.length > 0 ? <EvidenceSwitch ids={ids} /> : undefined, edit: open ? <EvidencePencil id={open} /> : undefined }
}

/**
 * The controls of a box that is not evidence: its switch, and the pencil that opens the box itself. It has a switch
 * when the operator it goes into has an identity (switchId: what switches it off). It has a pencil when it is worked
 * out from inputs (`operation`), whether or not any of them is a parameter, or when it depends on a parameter at all
 * (params: its own and those of the boxes that go into it).
 */
export function boxControls(switchId: string | undefined, params: string[], title: string, operation: boolean): CardControls | undefined {
  const edit = operation || params.length > 0
  if (!switchId && !edit) return undefined
  return { leading: switchId ? <EvidenceSwitch ids={[switchId]} plain /> : undefined, edit: edit ? <EditParams ids={params} title={title} /> : undefined }
}

/** The parameters, their values and how to change one: the scenario's, for every pencil that opens parameters. */
export const ParamsEditContext = createContext<{ inputs: Input[]; values: Values; onChange: (id: string, x: number) => void; scenario?: ReactNode } | undefined>(undefined)

/**
 * The pencil of a box that is not evidence: it opens the box itself, the same card drawn by the same drawing, with
 * its formula, and under it every parameter the box depends on, to change: first those that go straight into it,
 * then those of each box above it, the nearest first, each listed once (paramGroups). `ids`: every parameter the box
 * depends on; with none it still opens the box, with no parameters under it. With `scenario`, the scenario picker comes before
 * the parameters: it sets every value below. `big`: an outlined button with words under the card's title (the
 * Parameters card), instead of the small pencil in its corner.
 */
export function EditParams({ ids, title, scenario, big }: { ids: string[]; title: string; scenario?: ReactNode; big?: boolean }) {
  const { ui } = useI18n()
  const p = useContext(ParamsEditContext)
  const node = useCardNode()
  const opened = useOpenedCard()
  const [open, setOpen] = useState(false)
  if (!p) return null
  // The parameters among these ids, in the ids' order (a box's: as its formula reads them). The n of a share counted
  // as x of n is edited with its share.
  const fields = (wanted: string[]) => {
    const at = (i: Input) => (wanted.includes(i.id) ? wanted.indexOf(i.id) : i.total !== undefined ? wanted.indexOf(totalOf(i.id)) : -1)
    return p.inputs.filter((i) => at(i) >= 0).sort((a, b) => at(a) - at(b))
  }
  // The card is already opened on its own: its pencil has nothing more to open.
  if (node && opened?.key === node.key) return null
  const close = () => setOpen(false)
  return (
    <Box className={big ? undefined : 'node-actions'} sx={{ display: 'flex' }}>
      {big ? (
        <Button
          variant="outlined"
          startIcon={<PencilIcon size={16} />}
          // Sentence case, as the app's other buttons with words (All operators).
          sx={{ textTransform: 'none' }}
          onClick={(e) => {
            e.stopPropagation()
            setOpen(true)
          }}
        >
          {ui.editParamsButton}
        </Button>
      ) : (
        <EditButton label={ui.editParams} onClick={() => setOpen(true)} />
      )}
      <Dialog open={open} onClose={close} onClick={(e) => e.stopPropagation()} maxWidth="md" fullWidth scroll="paper" aria-label={title}>
        <DialogContent>
          <Stack spacing={2}>
            {/* The card itself: its title, text, formula and switches, and its inputs one click away. */}
            {node && <OpenedCard node={node} onClose={close} />}
            {scenario && <Box sx={{ display: 'flex', justifyContent: 'center' }}>{scenario}</Box>}
            {open && <ParamList groups={node ? paramGroups(node) : [{ params: ids }]} fields={fields} />}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={close}>{ui.close}</Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}

/**
 * The parameters a box depends on, by the box they go straight into: under "Into this box" those that go into the
 * box itself, then under each box above it (by its title) those that go into that one. Boxes with the same title that
 * go into boxes with the same title (the same step for another case) are one group: a reader could not tell them apart.
 * A title that still stands for more than one group (Likelihood if he did it, for age and for height) says which box it
 * goes into. A share counted as x of n is one row, listed where the first of the two is.
 */
function ParamList({ groups, fields }: { groups: ParamGroup[]; fields: (ids: string[]) => Input[] }) {
  const { ui } = useI18n()
  const p = useContext(ParamsEditContext)!
  const shown = new Set<string>()
  const rows: { key: string; title?: ReactNode; into?: ReactNode; inputs: Input[] }[] = []
  for (const g of groups) {
    const inputs = fields(g.params).filter((i) => !shown.has(i.id))
    for (const i of inputs) shown.add(i.id)
    if (inputs.length === 0) continue
    const title = g.via?.card.title
    const into = g.into?.card.title
    const same = typeof title === 'string' ? rows.find((r) => r.title === title && r.into === into) : undefined
    if (same) same.inputs.push(...inputs)
    else rows.push({ key: g.via?.key ?? '', title, into, inputs })
  }
  // A row with reasoning in any group: every row keeps the place of its button, so the fields line up across the groups.
  const room = rows.some((r) => r.inputs.some((i) => i.reasoning !== undefined))
  const repeated = (title: ReactNode) => typeof title === 'string' && rows.filter((r) => r.title === title).length > 1
  // The rows alternate across the whole list, groups and all: how many come before each group.
  const before = rows.map((_, n) => rows.slice(0, n).reduce((a, r) => a + r.inputs.length, 0))
  return (
    <Stack spacing={1.5} data-params-list>
      {rows.map(({ key, title, inputs }, n) => (
        <Box key={key} data-param-group={key}>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }} data-param-group-title>
            {key ? (
              <>
                {ui.paramsInto}{' '}
                <Box component="span" sx={{ fontWeight: 600, color: 'text.primary' }}>
                  {title}
                </Box>
                {repeated(title) && rows[n].into && <> ({rows[n].into})</>}
              </>
            ) : (
              ui.paramsIntoThis
            )}
          </Typography>
          <ParamRows inputs={inputs} values={p.values} onChange={p.onChange} from={before[n]} room={room} />
        </Box>
      ))}
    </Stack>
  )
}

/** The pencil as drawn on every box that stands for evidence, for the key to the controls (a picture: it does nothing). */
export function PencilSample() {
  const { ui } = useI18n()
  return <EditButton label={ui.editEvidence} onClick={() => {}} />
}
