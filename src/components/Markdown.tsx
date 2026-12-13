import { Box, Link, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material'
import { parse, type Inline } from '../library/markdown'

function Spans({ text }: { text: Inline[] }) {
  return (
    <>
      {text.map((x, n) =>
        x.t === 'b' ? (
          <b key={n}>{x.s}</b>
        ) : x.t === 'i' ? (
          <i key={n}>{x.s}</i>
        ) : x.t === 'a' ? (
          <Link key={n} href={x.href} target="_blank" rel="noreferrer">
            {x.s}
          </Link>
        ) : (
          <span key={n}>{x.s}</span>
        ),
      )}
    </>
  )
}

/** A write-up's Markdown, drawn with the app's typography. */
export default function Markdown({ source }: { source: string }) {
  return (
    <Box sx={{ '& > *:first-of-type': { mt: 0 } }}>
      {parse(source).map((b, n) => {
        if (b.t === 'h')
          return (
            <Typography key={n} variant={b.level <= 2 ? 'h6' : 'subtitle1'} component={`h${Math.min(b.level + 1, 6)}` as 'h3'} sx={{ mt: 3, mb: 1, fontWeight: 600 }}>
              <Spans text={b.text} />
            </Typography>
          )
        if (b.t === 'p')
          return (
            <Typography key={n} variant="body2" sx={{ mb: 1.25 }}>
              <Spans text={b.text} />
            </Typography>
          )
        if ('items' in b)
          return (
            <Box key={n} component={b.t} sx={{ mt: 0, mb: 1.25, pl: 3 }}>
              {b.items.map((item, k) => (
                <Typography key={k} component="li" variant="body2" sx={{ mb: 0.5 }}>
                  <Spans text={item} />
                </Typography>
              ))}
            </Box>
          )
        return (
          <Box key={n} sx={{ overflowX: 'auto', mb: 2 }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  {b.head.map((c, k) => (
                    <TableCell key={k} sx={{ fontWeight: 600 }}>
                      <Spans text={c} />
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {b.rows.map((r, k) => (
                  <TableRow key={k}>
                    {r.map((c, j) => (
                      <TableCell key={j}>
                        <Spans text={c} />
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        )
      })}
    </Box>
  )
}
