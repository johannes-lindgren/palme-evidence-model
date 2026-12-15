import { useState } from 'react'
import { Box, IconButton, ListItemIcon, ListItemText, Menu, MenuItem, Snackbar, SvgIcon, TextField, Tooltip } from '@mui/material'
import { scenarioFileName, scenarioJson } from '../model/scenarioJson'
import type { CustomScenario } from '../model/scenarioStore'
import type { Preset, Values } from '../model/types'
import { useI18n } from '../i18n'

interface Props {
  builtIn: Preset[]
  custom: CustomScenario[]
  /** Whether a custom scenario still fits the model; one that does not is marked, and cannot be picked. */
  fits: (c: CustomScenario) => boolean
  current: string
  onSelect: (id: string) => void
  onDelete: (id: string) => void
  /** The picked scenario's values and what is switched off, for saving it as JSON. */
  values: Values
  off: ReadonlySet<string>
}

/** Save the scenario as JSON: copy it, or download it as a file. */
function SaveJson({ name, values, off }: { name: string; values: Values; off: ReadonlySet<string> }) {
  const { ui } = useI18n()
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const [note, setNote] = useState<string>()
  const json = () => scenarioJson(name, values, off)
  const copy = async () => {
    setAnchor(null)
    try {
      // No clipboard at all on a page without https: that fails here too, and says so.
      await navigator.clipboard.writeText(json())
      setNote(ui.json.copied)
    } catch {
      setNote(ui.json.copyFailed)
    }
  }
  const download = () => {
    setAnchor(null)
    const url = URL.createObjectURL(new Blob([json()], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = scenarioFileName(name)
    a.click()
    URL.revokeObjectURL(url)
  }
  return (
    <>
      <Tooltip title={ui.json.save}>
        <IconButton size="small" aria-label={ui.json.save} aria-haspopup="menu" onClick={(e) => setAnchor(e.currentTarget)}>
          {/* Curly braces: the scenario as JSON. */}
          <SvgIcon fontSize="small">
            <path d="M8 3a2 2 0 0 0-2 2v4a2 2 0 0 1-2 2H3v2h1a2 2 0 0 1 2 2v4a2 2 0 0 0 2 2h2v-2H8v-5a2 2 0 0 0-2-2 2 2 0 0 0 2-2V5h2V3zm8 0a2 2 0 0 1 2 2v4a2 2 0 0 0 2 2h1v2h-1a2 2 0 0 0-2 2v4a2 2 0 0 1-2 2h-2v-2h2v-5a2 2 0 0 1 2-2 2 2 0 0 1-2-2V5h-2V3z" />
          </SvgIcon>
        </IconButton>
      </Tooltip>
      <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
        <MenuItem onClick={copy}>
          <ListItemIcon>
            <SvgIcon fontSize="small">
              <path d="M16 1H4a2 2 0 0 0-2 2v14h2V3h12zm3 4H8a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2m0 16H8V7h11z" />
            </SvgIcon>
          </ListItemIcon>
          <ListItemText>{ui.json.copy}</ListItemText>
        </MenuItem>
        <MenuItem onClick={download}>
          <ListItemIcon>
            <SvgIcon fontSize="small">
              <path d="M5 20h14v-2H5zM19 9h-4V3H9v6H5l7 7z" />
            </SvgIcon>
          </ListItemIcon>
          <ListItemText>{ui.json.download}</ListItemText>
        </MenuItem>
      </Menu>
      <Snackbar open={!!note} autoHideDuration={2500} onClose={() => setNote(undefined)} message={note} />
    </>
  )
}

/**
 * Pick a scenario. Changing an input makes a custom one by itself (see useScenarios), so there is no save
 * button; a custom one can be deleted with the cross beside it. The built-in ones cannot be changed or deleted.
 */
export default function PresetBar({ builtIn, custom, fits, current, onSelect, onDelete, values, off }: Props) {
  const { t, ui } = useI18n()
  const name = (c: CustomScenario) => `${ui.custom} ${c.n}`
  const b = builtIn.find((p) => p.id === current)
  const c = custom.find((x) => x.id === current)
  const currentName = b ? t(b.name) : c ? name(c) : current
  return (
    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
      <TextField
        select
        size="small"
        label={ui.preset}
        value={current}
        onChange={(e) => onSelect(e.target.value)}
        sx={{ minWidth: { xs: 150, sm: 170 } }}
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
            {fits(c) ? (
              <ListItemText>{name(c)}</ListItemText>
            ) : (
              <>
                <ListItemIcon>
                  <SvgIcon fontSize="small" color="warning">
                    <path d="M1 21h22L12 2zm12-3h-2v-2h2zm0-4h-2v-4h2z" />
                  </SvgIcon>
                </ListItemIcon>
                <ListItemText primary={name(c)} secondary={ui.outdated} />
              </>
            )}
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
      <SaveJson name={currentName} values={values} off={off} />
    </Box>
  )
}
