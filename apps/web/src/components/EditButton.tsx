import type { MouseEvent } from 'react'
import { ButtonBase, Tooltip } from '@mui/material'

/** The pencil, as drawn on every edit button. */
export function PencilIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z" />
    </svg>
  )
}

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
