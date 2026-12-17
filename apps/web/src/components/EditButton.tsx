import type { MouseEvent } from 'react'
import { ButtonBase, Tooltip } from '@mui/material'
import { PencilIcon } from '@repo/calc-view'

/** A small pencil in a card's corner that opens the card's dialog, so it is plain that the card can be opened. */
export default function EditButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Tooltip title={label} arrow>
      <ButtonBase
        aria-label={label}
        onClick={(e: MouseEvent) => {
          e.stopPropagation()
          onClick()
        }}
        sx={{ width: 22, height: 22, borderRadius: 1, color: 'text.secondary', '&:hover': { bgcolor: 'action.hover', color: 'primary.main' } }}
      >
        <PencilIcon />
      </ButtonBase>
    </Tooltip>
  )
}
