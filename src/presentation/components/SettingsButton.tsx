import { IconButton } from '@mui/material'
import { Settings } from 'lucide-react'

interface Props {
  onClick: () => void
  active?: boolean
}

/** Gear in the hub bar and every app bar — opens the settings page. */
export default function SettingsButton({ onClick, active = false }: Props) {
  return (
    <IconButton
      className={active ? 'icon-btn is-active' : 'icon-btn'}
      onClick={onClick}
      title="Settings"
      aria-label="Settings"
      aria-current={active ? 'page' : undefined}
      sx={{ width: 44, height: 44, border: '1px solid', borderColor: 'divider', bgcolor: 'background.paper', borderRadius: '12px' }}
    >
      <Settings size={18} aria-hidden="true" />
    </IconButton>
  )
}
