import { Box, Button } from '@mui/material'

/** A big button under the intro that scrolls the page down to the results, for readers who want the numbers first. */
export default function SkipToResults({ label, target }: { label: string; target: string }) {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'center' }}>
      <Button
        variant="contained"
        size="large"
        href={`#${target}`}
        onClick={(e) => {
          e.preventDefault()
          document.getElementById(target)?.scrollIntoView({ block: 'start', behavior: 'smooth' })
        }}
        endIcon={
          <Box component="svg" viewBox="0 0 24 24" aria-hidden sx={{ width: 28, height: 28, fill: 'currentColor' }}>
            <path d="M11 4h2v12l5.5-5.5 1.42 1.42L12 19.84l-7.92-7.92L5.5 10.5 11 16z" />
          </Box>
        }
        sx={{ px: 4, py: 1.5, fontSize: '1.15rem', borderRadius: 8 }}
      >
        {label}
      </Button>
    </Box>
  )
}
