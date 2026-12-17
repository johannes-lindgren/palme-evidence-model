import { useContext, useId, useState, type ChangeEvent, type KeyboardEvent } from 'react'
import { Box, Collapse, IconButton, Stack, Switch, TextField, Tooltip, Typography } from '@mui/material'
import { inRange, totalOf, type Range } from '@repo/calc'
import { betaQuantile } from '@repo/math'
import { parseNumber } from '@repo/format'
import { Chevron, InlineField } from '@repo/calc-view'
import { useI18n } from '../i18n'
import type { Input, Values } from '../model/types'
import { TOTAL_RANGE } from '../data/ranges'
import { SetValueContext } from './setValue'
import Markdown from './Markdown'

/**
 * Number field bound to a shared value. While you type it shows what you typed ("0,", ""); otherwise the shared
 * value, so the same parameter shown elsewhere stays in sync. Accepts a decimal comma. A value outside its range is
 * kept, and marked with what it can be.
 */
export function NumberField({ label, value, onChange, width = 110, range }: { label: string; value: number; onChange: (x: number) => void; width?: number; range?: Range }) {
  const { f, ui } = useI18n()
  // What is being typed; null when it is not being edited.
  const [text, setText] = useState<string | null>(null)
  const outside = Number.isFinite(value) && !inRange(value, range)
  const end = (x: number | undefined) => (x === undefined ? undefined : f.typed(x))
  return (
    <TextField
      size="small"
      value={text ?? f.value(value)}
      placeholder={ui.noValue}
      error={outside || (text !== null && parseNumber(text) === null && text.trim() !== '')}
      helperText={outside && ui.mustBe(end(range?.min), end(range?.max))}
      onBlur={() => setText(null)}
      onChange={(e) => {
        setText(e.target.value)
        const x = parseNumber(e.target.value)
        if (x !== null) onChange(x)
      }}
      slotProps={{ formHelperText: { sx: { mx: 0, whiteSpace: 'nowrap' } }, htmlInput: { inputMode: 'decimal', style: { textAlign: 'right' }, 'aria-label': label } }}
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

/**
 * A share counted as x of n, edited as two numbers in one row, with its mean and the range it plausibly lies
 * in (5% to 95% of Beta(x + 1, n − x + 1)).
 */
function CountOf({ label, x, n, range, onX, onN }: { label: string; x: number; n: number; range?: Range; onX: (x: number) => void; onN: (x: number) => void }) {
  const { f, ui, lang } = useI18n()
  const a = x + 1
  const b = n - x + 1
  const ok = x >= 0 && n >= x
  const pct = (p: number) => f.round(p * 100, 1) + (lang === 'sv' ? ' %' : '%')
  return (
    <Stack spacing={0.25} sx={{ alignItems: 'flex-end' }}>
      <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
        <NumberField key={lang + 'x'} label={label} value={x} onChange={onX} width={90} range={{ ...range, max: Math.max(n, 0) }} />
        <Typography variant="body2" color="text.secondary">
          {ui.countOf}
        </Typography>
        <NumberField key={lang + 'n'} label={`${label}: ${ui.countOf}`} value={n} onChange={onN} width={90} range={TOTAL_RANGE} />
      </Stack>
      {ok && (
        <Typography variant="caption" color="text.secondary">
          {ui.shareRange(pct(a / (a + b)), pct(betaQuantile(0.05, a, b)), pct(betaQuantile(0.95, a, b)))}
        </Typography>
      )}
    </Stack>
  )
}

/** The input for one parameter: a switch for yes/no, x of n for a counted share, otherwise a number field. */
export function ParamInput({ input, value, onChange, values, onSet }: { input: Input; value: number; onChange: (x: number) => void; /** For a counted share: all values, and a setter by id. */ values?: Values; onSet?: (id: string, x: number) => void }) {
  const { t, lang } = useI18n()
  const label = t(input.label)
  if (input.unit === '0/1') return <YesNo label={label} value={value} onChange={onChange} />
  if (input.total !== undefined && values && onSet) return <CountOf label={label} x={value} n={values[totalOf(input.id)]} range={input.range} onX={onChange} onN={(x) => onSet(totalOf(input.id), x)} />
  // Keyed by language so the typed text is rewritten with the new decimal mark.
  return <NumberField key={lang} label={label} value={value} onChange={onChange} range={input.range} />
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
            <ParamInput input={i} value={values[i.id]} onChange={(x) => onChange(i.id, x)} values={values} onSet={onChange} />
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

/**
 * A number inside a line of small text, editable in place: it looks like the bold number around it
 * (same font, no box, a dotted underline), and shows the plain number while you type in it.
 * Clicks and keys stay in the field, so typing in a clickable box does not open it. Red when the value is outside its range.
 */
export function InlineNumber({ label, value, shown, onChange, range }: { label: string; value: number; range?: Range; /** The number as written when not editing (8,358,139). */ shown: string; onChange: (x: number) => void }) {
  const { f, ui } = useI18n()
  const [text, setText] = useState<string | null>(null)
  const editing = text !== null
  const typed = editing ? parseNumber(text) : value
  const outside = Number.isFinite(value) && !inRange(value, range)
  const bad = outside || (editing && typed === null && text.trim() !== '')
  const current = editing ? text : shown
  const stop = (e: { stopPropagation: () => void }) => e.stopPropagation()
  return (
    <InlineField
      value={current}
      invalid={bad}
      inputMode="decimal"
      aria-label={label}
      aria-invalid={bad || undefined}
      title={outside ? ui.mustBe(range?.min === undefined ? undefined : f.typed(range.min), range?.max === undefined ? undefined : f.typed(range.max)) : undefined}
      onFocus={() => setText(Number.isFinite(value) ? f.value(value) : '')}
      onBlur={() => setText(null)}
      onChange={(e: ChangeEvent<HTMLInputElement>) => {
        setText(e.target.value)
        const x = parseNumber(e.target.value)
        if (x !== null) onChange(x)
      }}
      onClick={stop}
      onMouseDown={stop}
      onKeyDown={(e: KeyboardEvent) => {
        e.stopPropagation()
        if (e.key === 'Enter' || e.key === 'Escape') (e.target as HTMLInputElement).blur()
      }}
    />
  )
}

/**
 * Parameters as small text for a tree box: "Label: value unit", one after another. Inside a
 * SetValueContext provider the values can be typed in; yes/no values stay text.
 */
export function ParamSummary({ inputs, values, prefix }: { inputs: Input[]; values: Values; prefix?: string }) {
  const { t, ui, f, lang } = useI18n()
  const setValue = useContext(SetValueContext)
  if (inputs.length === 0) return null
  const written = (i: Input) => {
    const v = values[i.id]
    if (i.unit === '0/1') return v === 1 ? ui.yes : ui.no
    if (!Number.isFinite(v)) return ui.noValue
    if (i.total !== undefined) return `${f.value(v)} ${ui.countOf} ${f.value(values[totalOf(i.id)])}`
    // Large whole numbers get thousands separators, so 8358139 reads as 8,358,139.
    return f.typed(v)
  }
  const value = (i: Input) => {
    // A count, x of n: both numbers can be typed in.
    if (setValue && i.total !== undefined)
      return (
        <>
          <ValueEdit id={i.id} label={t(i.label)} values={values} range={{ ...i.range, max: Math.max(values[totalOf(i.id)], 0) }} /> {ui.countOf}{' '}
          <ValueEdit id={totalOf(i.id)} label={t(i.label)} values={values} range={TOTAL_RANGE} />
        </>
      )
    if (!setValue || i.unit === '0/1' || i.total !== undefined) return <b>{i.unit && i.unit !== '0/1' ? `${written(i)} ${i.unit}` : written(i)}</b>
    return (
      <>
        <InlineNumber key={lang} label={t(i.label)} value={values[i.id]} shown={Number.isFinite(values[i.id]) ? written(i) : ''} onChange={(x) => setValue(i.id, x)} range={i.range} />
        {i.unit && <b> {i.unit}</b>}
      </>
    )
  }
  return (
    <Typography variant="caption" color="text.secondary" component="div" sx={{ lineHeight: 1.5 }}>
      {prefix}
      {inputs.map((i, n) => (
        <span key={i.id}>
          {n > 0 && ' · '}
          {t(i.label)}: {value(i)}
        </span>
      ))}
    </Typography>
  )
}

/** One input's value in a line of text: typed in place inside a SetValueContext provider, else bold text. */
export function ValueEdit({ id, label, values, range }: { id: string; label: string; values: Values; range?: Range }) {
  const { f, lang } = useI18n()
  const setValue = useContext(SetValueContext)
  const v = values[id]
  const shown = f.typed(v)
  if (!setValue) return <b>{shown}</b>
  return <InlineNumber key={lang} label={label} value={v} shown={shown} onChange={(x) => setValue(id, x)} range={range} />
}

/** Whether a row's reasoning shows, how to change it, and the id of the text it shows. */
interface ReasoningToggle {
  open: boolean
  set: (open: boolean) => void
  shows: string
}

/** The width of the button that opens a row's reasoning, kept free on rows without any so the columns line up. */
const REASONING_BUTTON = 28

/**
 * The button at the end of a row with reasoning behind its value: a chevron pointing down, turned up while it shows.
 * At the row's right edge, also where a narrow screen wraps the row.
 */
function ReasoningButton({ label, open, set, shows }: { label: string } & ReasoningToggle) {
  const { ui } = useI18n()
  const name = open ? ui.hideReasoning(label) : ui.showReasoning(label)
  return (
    <IconButton data-button="reasoning" size="small" aria-expanded={open} aria-controls={shows} aria-label={name} title={name} onClick={() => set(!open)} sx={{ width: REASONING_BUTTON, height: REASONING_BUTTON, alignSelf: 'center', ml: 'auto', color: 'text.secondary' }}>
      <Chevron points={open ? 'up' : 'down'} />
    </IconButton>
  )
}

/**
 * One parameter on one line: name (source on hover), field, unit, how sure. `reasoning`: the button that opens the
 * reasoning behind its value, at the end of the line; `room`, with none, keeps that place free.
 */
export function ParamRow({ input, value, onChange, values, onSet, reasoning, room }: { input: Input; value: number; onChange: (x: number) => void; values?: Values; onSet?: (id: string, x: number) => void; reasoning?: ReasoningToggle; room?: boolean }) {
  const { t } = useI18n()
  return (
    // On a narrow screen the label has its own line, and the field, unit and status go on the next. All on the number's
    // line, also with what it must be written under the field.
    <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'baseline', flexWrap: { xs: 'wrap', sm: 'nowrap' } }}>
      <Tooltip title={t(input.source)}>
        <Typography variant="body2" sx={{ flex: { xs: '1 1 100%', sm: 1 }, minWidth: 0 }}>
          {t(input.label)}
        </Typography>
      </Tooltip>
      <ParamInput input={input} value={value} onChange={onChange} values={values} onSet={onSet} />
      <Typography variant="caption" color="text.secondary" sx={{ width: 28 }}>
        {input.unit === '0/1' ? '' : (input.unit ?? '')}
      </Typography>
      <StatusLabel input={input} />
      {reasoning ? <ReasoningButton label={t(input.label)} {...reasoning} /> : room && <Box sx={{ width: REASONING_BUTTON, flexShrink: 0 }} />}
    </Stack>
  )
}

/**
 * A row in a list of numbers to change, with the reasoning behind its value under it when there is any: folded at
 * first, opened from the chevron at the end of the row.
 */
function ParamListRow({ input, values, onChange, shaded, room }: { input: Input; values: Values; onChange: (id: string, x: number) => void; shaded: boolean; room: boolean }) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const shows = useId()
  const reasoning = t(input.reasoning)
  return (
    // A field stays white on a grey row: it still reads as a field.
    <Box data-param-row={input.id} data-shaded={shaded ? '1' : '0'} sx={{ px: 1, py: 0.75, borderRadius: 1, bgcolor: shaded ? 'action.hover' : undefined, '& .MuiInputBase-root': { bgcolor: 'background.paper' } }}>
      <ParamRow input={input} value={values[input.id]} onChange={(x) => onChange(input.id, x)} values={values} onSet={onChange} reasoning={reasoning ? { open, set: setOpen, shows } : undefined} room={room} />
      {reasoning && (
        <Collapse in={open} unmountOnExit>
          <Box id={shows} data-reasoning={input.id} sx={{ pt: 1, maxWidth: '75ch', color: 'text.secondary', '& > * > :last-child': { mb: 0 } }}>
            <Markdown source={reasoning} />
          </Box>
        </Collapse>
      )}
    </Box>
  )
}

/**
 * Rows of numbers to change, as every dialog lists them: every other row on a light grey, so the eye keeps to one row
 * from its label across to its field. `from`: how many rows come before these in the same list (a list in groups
 * alternates across them), so the first of these is grey when that is odd. A row with reasoning behind its value opens
 * to it from a chevron at its end.
 */
export function ParamRows({ inputs, values, onChange, from = 0, room: listRoom }: { inputs: Input[]; values: Values; onChange: (id: string, x: number) => void; from?: number; /** Keep the place of the reasoning button on every row: some row of the whole list has one. */ room?: boolean }) {
  const { t } = useI18n()
  // When any row opens to its reasoning, the others keep the place of its button, so the columns line up.
  const room = listRoom ?? inputs.some((i) => !!t(i.reasoning))
  return (
    <Stack data-param-rows>
      {inputs.map((i, n) => (
        <ParamListRow key={i.id} input={i} values={values} onChange={onChange} shaded={(from + n) % 2 === 1} room={room} />
      ))}
    </Stack>
  )
}
