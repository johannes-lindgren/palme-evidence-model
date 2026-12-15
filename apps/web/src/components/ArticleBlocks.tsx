import { Fragment, type ReactNode } from 'react'
import { Box, Link, Typography } from '@mui/material'
import { TEXT_COLUMN } from '../layout'
import { REPO_URL } from '../links'
import type { Block } from '../startText'

/** Where a [label](key) link in the start page's text goes. */
const LINKS: Record<string, string> = { repo: REPO_URL }

/** Text with [label](key) links, the keys looked up in LINKS. */
function Linked({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\[[^\]]+\]\([a-zA-Z]+\))/).map((part, i) => {
        const m = /^\[([^\]]+)\]\(([a-zA-Z]+)\)$/.exec(part)
        return m && LINKS[m[2]] ? (
          <Link key={i} href={LINKS[m[2]]} target="_blank" rel="noreferrer">
            {m[1]}
          </Link>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        )
      })}
    </>
  )
}

/** One section's text, block by block: headings, paragraphs and lists in the text column; slots drawn by the page. */
export default function ArticleBlocks({ blocks, slots }: { blocks: Block[]; slots: Partial<Record<'simple' | 'demo' | 'doubt', ReactNode>> }) {
  return (
    <Box>
      {blocks.map((b, i) => {
        if ('slot' in b) return <Box key={i} sx={{ my: 3 }}>{slots[b.slot]}</Box>
        if ('h' in b)
          return (
            <Typography key={i} variant="h4" component="h3" sx={{ mt: 3, mb: 1, ...TEXT_COLUMN }}>
              {b.h}
            </Typography>
          )
        if ('p' in b)
          return (
            <Typography key={i} variant="body2" sx={{ mb: 1.5, ...TEXT_COLUMN }}>
              <Linked text={b.p} />
            </Typography>
          )
        const items = 'ul' in b ? b.ul : b.ol
        return (
          <Box key={i} component={'ul' in b ? 'ul' : 'ol'} sx={{ mt: 0, mb: 1.5, pl: 3, ...TEXT_COLUMN, '& li': { typography: 'body2', mb: 0.5 } }}>
            {items.map((t, j) => (
              <li key={j}>
                <Linked text={t} />
              </li>
            ))}
          </Box>
        )
      })}
    </Box>
  )
}
