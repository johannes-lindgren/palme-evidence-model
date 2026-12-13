import { Box, Link, Typography } from '@mui/material'
import type { Vector } from '@repo/calc'
import { useI18n, type Text } from '../i18n'

/** Short lists are shown entry by entry; longer ones (a table by age) as a summary. */
const LIST_UP_TO = 12

/**
 * A vector in a calculation tree: its title, then each entry with its own source (what each witness said),
 * or, for a long table, how many entries and their total; and the table's source.
 */
export default function VectorInfo({ v, format }: { v: Vector<Text>; format: (x: number, unit: string) => string }) {
  const { t, ui, lang } = useI18n()
  const n = (x: number) => x.toLocaleString(lang === 'sv' ? 'sv-SE' : 'en-GB')
  const source = (href: string) => (
    <Link href={href} target="_blank" rel="noopener" underline="hover" sx={{ ml: 0.5 }}>
      {ui.source}
    </Link>
  )
  return (
    <Typography variant="caption" color="text.secondary" component="div" sx={{ lineHeight: 1.5 }}>
      <Box component="span" sx={{ fontWeight: 600, color: 'text.primary' }}>
        {t(v.title)}
      </Box>
      {v.entries.length <= LIST_UP_TO ? (
        v.entries.map((e, i) => (
          <Box key={i}>
            {e.label !== undefined && `${t(e.label)}: `}
            <b>{format(e.value, v.unit)}</b>
            {e.source && source(e.source)}
          </Box>
        ))
      ) : (
        <Box>
          {ui.vectorRows(n(v.entries.length), n(v.entries.reduce((s, e) => s + e.value, 0)))}
        </Box>
      )}
      {v.source && <Box>{source(v.source)}</Box>}
    </Typography>
  )
}
