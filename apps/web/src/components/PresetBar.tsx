import { IconButton, ListItemText, MenuItem, SvgIcon, TextField, Tooltip } from '@mui/material'
import type { CustomScenario } from '../model/scenarioStore'
import type { Preset } from '../model/types'
import { useI18n } from '../i18n'

interface Props {
  builtIn: Preset[]
  custom: CustomScenario[]
  current: string
  onSelect: (id: string) => void
  onDelete: (id: string) => void
}

/**
 * Pick a scenario. Changing an input makes a custom one by itself (see useScenarios), so there is no save
 * button; a custom one can be deleted with the cross beside it. The built-in ones cannot be changed or deleted.
 */
export default function PresetBar({ builtIn, custom, current, onSelect, onDelete }: Props) {
  const { t, ui } = useI18n()
  const name = (c: CustomScenario) => `${ui.custom} ${c.n}`
  return (
    <TextField
      select
      size="small"
      label={ui.preset}
      value={current}
      onChange={(e) => onSelect(e.target.value)}
      sx={{ minWidth: 170 }}
      slotProps={{
        select: {
          renderValue: (id) => {
            const b = builtIn.find((p) => p.id === id)
            const c = custom.find((x) => x.id === id)
            return b ? t(b.name) : c ? name(c) : ''
          },
        },
      }}
    >
      {builtIn.map((p) => (
        <MenuItem key={p.id} value={p.id}>
          <Tooltip title={t(p.note)} placement="right">
            <span>{t(p.name)}</span>
          </Tooltip>
        </MenuItem>
      ))}
      {custom.map((c) => (
        <MenuItem key={c.id} value={c.id} sx={{ pr: 0.5 }}>
          <ListItemText>{name(c)}</ListItemText>
          <IconButton
            size="small"
            aria-label={`${ui.delete} ${name(c)}`}
            // Delete only: not also pick it.
            onClick={(e) => {
              e.stopPropagation()
              onDelete(c.id)
            }}
            sx={{ ml: 1 }}
          >
            <SvgIcon fontSize="small">
              <path d="M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
            </SvgIcon>
          </IconButton>
        </MenuItem>
      ))}
    </TextField>
  )
}
