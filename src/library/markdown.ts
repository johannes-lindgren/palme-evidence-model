/**
 * A small Markdown parser for write-ups: headings, paragraphs, bullet and numbered lists, tables,
 * and inline bold, italic and links. Enough for our own texts; no HTML.
 */

export type Inline = { t: 'text' | 'b' | 'i'; s: string } | { t: 'a'; s: string; href: string }

export type Block = { t: 'h'; level: number; text: Inline[] } | { t: 'p'; text: Inline[] } | { t: 'ul' | 'ol'; items: Inline[][] } | { t: 'table'; head: Inline[][]; rows: Inline[][][] }

/** **bold**, *italic*, [text](url). */
export function inline(s: string): Inline[] {
  const out: Inline[] = []
  const re = /\*\*(.+?)\*\*|\*(.+?)\*|\[([^\]]+)\]\(([^)\s]+)\)/g
  let last = 0
  for (const m of s.matchAll(re)) {
    if (m.index > last) out.push({ t: 'text', s: s.slice(last, m.index) })
    if (m[1] !== undefined) out.push({ t: 'b', s: m[1] })
    else if (m[2] !== undefined) out.push({ t: 'i', s: m[2] })
    else out.push({ t: 'a', s: m[3], href: m[4] })
    last = m.index + m[0].length
  }
  if (last < s.length) out.push({ t: 'text', s: s.slice(last) })
  return out
}

const cells = (line: string) =>
  line
    .trim()
    .replace(/^\||\|$/g, '')
    .split('|')
    .map((c) => inline(c.trim()))

export function parse(md: string): Block[] {
  const lines = md.replace(/\r\n/g, '\n').split('\n')
  const blocks: Block[] = []
  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    if (!line.trim()) {
      i++
      continue
    }
    const h = /^(#{1,6})\s+(.*)$/.exec(line)
    if (h) {
      blocks.push({ t: 'h', level: h[1].length, text: inline(h[2]) })
      i++
      continue
    }
    if (line.trim().startsWith('|')) {
      const rows: string[] = []
      while (i < lines.length && lines[i].trim().startsWith('|')) rows.push(lines[i++])
      const body = rows.slice(1).filter((r) => !/^\s*\|[\s:|-]+\|\s*$/.test(r))
      blocks.push({ t: 'table', head: cells(rows[0]), rows: body.map(cells) })
      continue
    }
    const bullet = /^\s*[-*]\s+/
    const number = /^\s*\d+\.\s+/
    if (bullet.test(line) || number.test(line)) {
      const re = bullet.test(line) ? bullet : number
      const items: Inline[][] = []
      while (i < lines.length && re.test(lines[i])) items.push(inline(lines[i++].replace(re, '')))
      blocks.push({ t: re === bullet ? 'ul' : 'ol', items })
      continue
    }
    const para: string[] = []
    while (i < lines.length && lines[i].trim() && !/^(#{1,6}\s|\s*\||\s*[-*]\s+|\s*\d+\.\s+)/.test(lines[i])) para.push(lines[i++].trim())
    blocks.push({ t: 'p', text: inline(para.join(' ')) })
  }
  return blocks
}
