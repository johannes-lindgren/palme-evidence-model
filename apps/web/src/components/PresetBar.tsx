import { useEffect, useState } from 'react'
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField, Tooltip } from '@mui/material'
import type { Preset, Values } from '../model/types'
import { UI, useI18n } from '../i18n'

const STORAGE_KEY = 'palme-bayes-presets'
const CHANGED = 'palme-bayes-presets-changed'

function loadSaved(): Preset[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as Preset[]) : []
  } catch {
    return []
  }
}

interface Props {
  builtIn: Preset[]
  defaults: Values
  values: Values
  onApply: (values: Values) => void
}

/** Pick a preset, or save the current inputs under a name (kept in this browser). */
export default function PresetBar({ builtIn, defaults, values, onApply }: Props) {
  const { t, ui } = useI18n()
  const [saved, setSaved] = useState<Preset[]>(loadSaved)
  const [dialog, setDialog] = useState(false)
  const [name, setName] = useState('')

  const all = [...builtIn, ...saved]
  const full = (p: Preset): Values => ({ ...defaults, ...p.values }) as Values
  const matches = (p: Preset) => Object.keys(defaults).every((k) => Object.is(full(p)[k], values[k]))
  const current = all.find(matches)?.id ?? 'custom'
  const isSaved = saved.some((p) => p.id === current)

  // The picker is shown in several places: one saving or deleting tells the others.
  useEffect(() => {
    const reload = () => setSaved(loadSaved())
    window.addEventListener(CHANGED, reload)
    return () => window.removeEventListener(CHANGED, reload)
  }, [])

  const store = (next: Preset[]) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    window.dispatchEvent(new Event(CHANGED))
  }

  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
      <TextField
        select
        size="small"
        label={ui.preset}
        value={current}
        onChange={(e) => {
          const p = all.find((x) => x.id === e.target.value)
          if (p) onApply(full(p))
        }}
        sx={{ minWidth: 170 }}
      >
        {all.map((p) => (
          <MenuItem key={p.id} value={p.id}>
            <Tooltip title={t(p.note)} placement="right">
              <span>{t(p.name)}</span>
            </Tooltip>
          </MenuItem>
        ))}
        {current === 'custom' && (
          <MenuItem value="custom" disabled>
            {ui.custom}
          </MenuItem>
        )}
      </TextField>
      <Button size="small" onClick={() => setDialog(true)}>
        {ui.saveAs}
      </Button>
      {isSaved && (
        <Button size="small" color="error" onClick={() => store(saved.filter((p) => p.id !== current))}>
          {ui.delete}
        </Button>
      )}

      <Dialog open={dialog} onClose={() => setDialog(false)}>
        <DialogTitle>{ui.saveDialogTitle}</DialogTitle>
        <DialogContent>
          <TextField autoFocus fullWidth label={ui.name} value={name} onChange={(e) => setName(e.target.value)} sx={{ mt: 1 }} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialog(false)}>{ui.cancel}</Button>
          <Button
            disabled={!name.trim()}
            onClick={() => {
              const changed = Object.fromEntries(Object.keys(values).filter((k) => !Object.is(values[k], defaults[k])).map((k) => [k, values[k]]))
              store([...saved.filter((p) => t(p.name) !== name.trim()), { id: `user-${Date.now()}`, name: name.trim(), note: { en: UI.en.savedNote, sv: UI.sv.savedNote }, values: changed }])
              setName('')
              setDialog(false)
            }}
          >
            {ui.save}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  )
}
