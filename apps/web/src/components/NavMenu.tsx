import { useState } from 'react'
import { IconButton, Menu, MenuItem, SvgIcon } from '@mui/material'
import { useI18n } from '../i18n'

export interface NavLink {
  label: string
  /** Whether it is the page now open. */
  current?: boolean
  onClick: () => void
}

/** The top bar's links behind one button, where the screen is too narrow to have them side by side. */
export default function NavMenu({ links }: { links: NavLink[] }) {
  const { ui } = useI18n()
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  return (
    <>
      <IconButton edge="end" aria-label={ui.menu} aria-haspopup="menu" aria-expanded={!!anchor} onClick={(e) => setAnchor(e.currentTarget)}>
        <SvgIcon>
          <path d="M3 18h18v-2H3zm0-5h18v-2H3zm0-7v2h18V6z" />
        </SvgIcon>
      </IconButton>
      <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
        {links.map((l) => (
          <MenuItem
            key={l.label}
            selected={l.current}
            onClick={() => {
              setAnchor(null)
              l.onClick()
            }}
          >
            {l.label}
          </MenuItem>
        ))}
      </Menu>
    </>
  )
}
