import { Fragment, type ReactNode } from 'react'
import { Box, Link, Typography } from '@mui/material'
import { TEXT_COLUMN } from '../layout'
import { REPO_URL } from '../links'
import type { Block } from '../startText'

/** Where a [label](key) link in the start page's text goes. */
const LINKS: Record<string, string> = { repo: REPO_URL }

/** Pages of the app itself, by link key: their address, and how to open them without loading the app again. */
type Pages = Record<string, { href: string; open: () => void }>

/** Text with [label](key) links, the keys looked up in the app's own pages and in LINKS. */
function Linked({ text, pages }: { text: string; pages: Pages }) {
  return (
    <>
      {text.split(/(\[[^\]]+\]\([a-zA-Z]+\))/).map((part, i) => {
        const m = /^\[([^\]]+)\]\(([a-zA-Z]+)\)$/.exec(part)
        const page = m && pages[m[2]]
        if (page)
          return (
            <Link
              key={i}
              href={page.href}
              onClick={(e) => {
                // Ctrl, cmd or shift click: a new tab or window, as for any link.
                if (e.ctrlKey || e.metaKey || e.shiftKey) return
                e.preventDefault()
                page.open()
              }}
            >
              {m[1]}
            </Link>
          )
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
export default function ArticleBlocks({ blocks, pages, slots }: { blocks: Block[]; pages: Pages; slots: Partial<Record<'simple' | 'demo' | 'doubt' | 'skip', ReactNode>> }) {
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
              <Linked text={b.p} pages={pages} />
            </Typography>
          )
        const items = 'ul' in b ? b.ul : b.ol
        return (
          <Box key={i} component={'ul' in b ? 'ul' : 'ol'} sx={{ mt: 0, mb: 1.5, pl: 3, ...TEXT_COLUMN, '& li': { typography: 'body2', mb: 0.5 } }}>
            {items.map((t, j) => (
              <li key={j}>
                <Linked text={t} pages={pages} />
              </li>
            ))}
          </Box>
        )
      })}
    </Box>
  )
}
