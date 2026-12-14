import { Table, TableBody, TableCell, TableHead, TableRow } from '@mui/material'
import { useI18n } from '../i18n'
import type { Model, Values } from '../model/types'
import { ParamInput, StatusLabel } from './ParamField'

interface Props {
  model: Model
  values: Values
  onChange: (id: string, x: number) => void
}

/** All global parameters in one place (handover §0 item 6): value, unit, label, source. */
export default function ParameterTable({ model, values, onChange }: Props) {
  const { t, ui } = useI18n()
  return (
    <Table size="small" sx={{ '& td, & th': { verticalAlign: 'top' } }}>
      <TableHead>
        <TableRow>
          <TableCell>{ui.parameters}</TableCell>
          <TableCell align="right">{ui.value}</TableCell>
          <TableCell>{ui.unit}</TableCell>
          <TableCell>{ui.howSure}</TableCell>
          <TableCell>{ui.source}</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {model.inputs.map((i) => (
          <TableRow key={i.id}>
            <TableCell sx={{ minWidth: 180 }}>{t(i.label)}</TableCell>
            <TableCell align="right">
              <ParamInput input={i} value={values[i.id]} onChange={(x) => onChange(i.id, x)} values={values} onSet={onChange} />
            </TableCell>
            <TableCell>{i.unit === '0/1' ? '' : (i.unit ?? '')}</TableCell>
            <TableCell>
              <StatusLabel input={i} />
            </TableCell>
            <TableCell sx={{ color: 'text.secondary' }}>{t(i.source)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
