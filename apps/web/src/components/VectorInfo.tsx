import type { ReactNode } from 'react'
import { Box, Link, Typography } from '@mui/material'
import type { Vector } from '@repo/calc'
import { Tex, ValueBadge } from '@repo/calc-view'
import { useI18n, type Text } from '../i18n'

/** Short lists are shown entry by entry; longer ones (a table by age) as a summary. */
const LIST_UP_TO = 12

/**
 * A vector in a calculation tree: its symbol and title, then one row per entry, named by its label (a witness), with
 * its number on a badge like every other given number, typed in there when the entry is a parameter, and its own
 * source. A long table (men by age) is summed up instead: how many entries and their total, and the table's source.
 */
export default function VectorInfo({ v, format, edit }: { v: Vector<Text>; format: (x: number, unit: string) => string; /** An entry's field, by its parameter. */ edit?: (id: string) => ReactNode }) {
  const { t, ui, f } = useI18n()
  const n = f.count
  const source = (href: string) => (
    <Link href={href} target="_blank" rel="noopener" underline="hover" variant="caption">
      {ui.source}
    </Link>
  )
  return (
    <Box data-vector={v.id} sx={{ textAlign: 'left' }}>
      <Typography variant="body2" color="text.secondary" component="div" sx={{ lineHeight: 1.4, textAlign: 'center' }}>
        {v.symbol && (
          <>
            <Tex latex={v.symbol} />{' '}
          </>
        )}
        {t(v.title)}
        {!v.key && ` (${v.unit === 'years' ? ui.yearsUnit : v.unit})`}
      </Typography>
      {v.description !== undefined && (
        <Typography variant="caption" color="text.secondary" component="div" sx={{ textAlign: 'center', mb: 0.5 }}>
          {t(v.description)}
        </Typography>
      )}
      {v.entries.length <= LIST_UP_TO ? (
        v.entries.map((e, i) => (
          // Every other row on a light grey, as in the lists of numbers to change: the eye keeps to one row.
          <Box key={i} data-vector-row sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 0.75, py: 0.5, borderRadius: 1, bgcolor: i % 2 === 1 ? 'action.hover' : undefined }}>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography variant="body2" component="div" sx={{ lineHeight: 1.3 }}>
                {e.label !== undefined ? t(e.label) : i + 1}
              </Typography>
              {e.source && source(e.source)}
            </Box>
            <ValueBadge between editable={e.input !== undefined && !!edit} label={e.input !== undefined && edit ? edit(e.input) : format(e.value, v.unit)} />
          </Box>
        ))
      ) : (
        <Typography variant="caption" color="text.secondary" component="div" sx={{ textAlign: 'center' }}>
          {ui.vectorRows(n(v.entries.length), n(v.entries.reduce((s, e) => s + e.value, 0)))}
        </Typography>
      )}
      {v.source && <Box sx={{ textAlign: 'center' }}>{source(v.source)}</Box>}
    </Box>
  )
}
