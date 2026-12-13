import { useState } from 'react'
import { Box, Stack, Switch, TextField, Tooltip, Typography } from '@mui/material'
import { parseNumber } from '../format'
import { useI18n } from '../i18n'
import type { Input, Values } from '../model/types'

/**
 * Number field bound to a shared value. It keeps what you type ("0,", "")
 * while it still means the same number, and otherwise shows the shared value,
 * so the same parameter shown elsewhere stays in sync. Accepts a decimal comma.
 */
export function NumberField({ label, value, onChange, width = 110 }: { label: string; value: number; onChange: (x: number) => void; width?: number }) {
  const { f, ui } = useI18n()
  const [text, setText] = useState(f.value(value))
  const typed = parseNumber(text)
  const same = typed === value || (typed === null && !Number.isFinite(value))
  // Mid-edit or no value: show what was typed. Otherwise follow the shared value.
  const shown = same ? text : f.value(value)
  return (
    <TextField
      size="small"
      value={shown}
      placeholder={ui.noValue}
      error={typed === null && text.trim() !== ''}
      onChange={(e) => {
        setText(e.target.value)
        const x = parseNumber(e.target.value)
        if (x !== null) onChange(x)
      }}
      slotProps={{ htmlInput: { inputMode: 'decimal', style: { textAlign: 'right' }, 'aria-label': label } }}
      sx={{ width, flexShrink: 0 }}
    />
  )
}

export function StatusLabel({ input }: { input: Input }) {
  const { ui } = useI18n()
  return (
    <Typography component="span" variant="caption" color="text.secondary" sx={{ width: 120, flexShrink: 0, display: 'inline-block' }}>
      {ui.status[input.status]}
    </Typography>
  )
}

/** A yes/no parameter (stored as 1 or 0) as a switch. */
function YesNo({ label, value, onChange }: { label: string; value: number; onChange: (x: number) => void }) {
  const { ui } = useI18n()
  return (
    <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', width: 110, flexShrink: 0, justifyContent: 'flex-end' }}>
      <Typography variant="body2" color="text.secondary">
        {value === 1 ? ui.yes : ui.no}
      </Typography>
      <Switch size="small" checked={value === 1} onChange={(e) => onChange(e.target.checked ? 1 : 0)} slotProps={{ input: { 'aria-label': label } }} />
    </Stack>
  )
}

/** The input for one parameter: a switch for yes/no, otherwise a number field. */
export function ParamInput({ input, value, onChange }: { input: Input; value: number; onChange: (x: number) => void }) {
  const { t, lang } = useI18n()
  const label = t(input.label)
  if (input.unit === '0/1') return <YesNo label={label} value={value} onChange={onChange} />
  // Keyed by language so the typed text is rewritten with the new decimal mark.
  return <NumberField key={lang} label={label} value={value} onChange={onChange} />
}

/** Parameters as a compact grid for tree boxes: name above, then field, unit and how sure. */
export function ParamGrid({ inputs, values, onChange }: { inputs: Input[]; values: Values; onChange: (id: string, x: number) => void }) {
  const { t, ui } = useI18n()
  if (inputs.length === 0) return null
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', columnGap: 2, rowGap: 1 }}>
      {inputs.map((i) => (
        <Box key={i.id} sx={{ minWidth: 0 }}>
          <Tooltip title={t(i.source)}>
            <Typography variant="caption" color="text.secondary" component="div" sx={{ lineHeight: 1.3, mb: 0.25 }}>
              {t(i.label)}
            </Typography>
          </Tooltip>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <ParamInput input={i} value={values[i.id]} onChange={(x) => onChange(i.id, x)} />
            {i.unit && i.unit !== '0/1' && (
              <Typography variant="caption" color="text.secondary">
                {i.unit}
              </Typography>
            )}
            <Typography variant="caption" color="text.secondary">
              {ui.status[i.status]}
            </Typography>
          </Stack>
        </Box>
      ))}
    </Box>
  )
}

/** Parameters as small read-only text for a tree box: "Label: value unit", one after another. */
export function ParamSummary({ inputs, values, prefix }: { inputs: Input[]; values: Values; prefix?: string }) {
  const { t, ui, f, lang } = useI18n()
  if (inputs.length === 0) return null
  const shown = (i: Input) => {
    const v = values[i.id]
    if (i.unit === '0/1') return v === 1 ? ui.yes : ui.no
    if (!Number.isFinite(v)) return ui.noValue
    // Large whole numbers get thousands separators, so 8358139 reads as 8,358,139.
    const s = Number.isInteger(v) && Math.abs(v) >= 10000 ? v.toLocaleString(lang === 'sv' ? 'sv-SE' : 'en-GB') : f.value(v)
    return i.unit ? `${s} ${i.unit}` : s
  }
  return (
    <Typography variant="caption" color="text.secondary" component="div" sx={{ lineHeight: 1.5 }}>
      {prefix}
      {inputs.map((i, n) => (
        <span key={i.id}>
          {n > 0 && ' · '}
          {t(i.label)}: <b>{shown(i)}</b>
        </span>
      ))}
    </Typography>
  )
}

/** The parameter's information text. Read-only for now; editable once there is a backend. */
export function InfoField({ input }: { input: Input }) {
  const { t, ui } = useI18n()
  return (
    <TextField
      label={`${ui.info}: ${t(input.label)}`}
      value={t(input.info) ?? ''}
      placeholder={ui.noInfo}
      multiline
      fullWidth
      size="small"
      slotProps={{ input: { readOnly: true, sx: { fontSize: '0.875rem' } }, inputLabel: { shrink: true } }}
    />
  )
}

/** One parameter on one line: name (source on hover), field, unit, how sure. */
export function ParamRow({ input, value, onChange }: { input: Input; value: number; onChange: (x: number) => void }) {
  const { t } = useI18n()
  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
      <Tooltip title={t(input.source)}>
        <Typography variant="body2" sx={{ flex: 1, minWidth: 0 }}>
          {t(input.label)}
        </Typography>
      </Tooltip>
      <ParamInput input={input} value={value} onChange={onChange} />
      <Typography variant="caption" color="text.secondary" sx={{ width: 28 }}>
        {input.unit === '0/1' ? '' : (input.unit ?? '')}
      </Typography>
      <StatusLabel input={input} />
    </Stack>
  )
}
