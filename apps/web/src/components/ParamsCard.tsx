import { useState, type ReactNode } from 'react'
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Divider } from '@mui/material'
import { NodeTree } from '@repo/calc-view'
import { useI18n } from '../i18n'

/**
 * The Parameters card: its title and description in the tree; clicked, it opens a dialog with the scenario on
 * top (it sets every value below), a divider, then the parameters.
 */
export default function ParamsCard({ title, description, scenario, children }: { title: string; description: string; scenario?: ReactNode; children: ReactNode }) {
  const { ui } = useI18n()
  const [open, setOpen] = useState(false)
  return (
    <>
      <NodeTree root={{ key: 'parameters', card: { value: true, title, description, onClick: () => setOpen(true) }, inputs: [], folds: false, startOpen: true }} />
      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="md" fullWidth scroll="paper">
        <DialogTitle>{title}</DialogTitle>
        <DialogContent dividers>
          {scenario && (
            <>
              <Box sx={{ display: 'flex', justifyContent: 'center', pb: 0.5 }}>{scenario}</Box>
              <Divider sx={{ my: 1.5 }} />
            </>
          )}
          {children}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>{ui.close}</Button>
        </DialogActions>
      </Dialog>
    </>
  )
}
