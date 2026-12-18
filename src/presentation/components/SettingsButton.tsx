import { ButtonBase, IconButton } from '@mui/material'
import { Settings } from 'lucide-react'

interface Props {
  onClick: () => void
  active?: boolean
  variant?: 'icon' | 'side'
  showLabel?: boolean
}

/** Gear in the hub bar — opens the settings page (single source for both placements, CRIT-105). */
export default function SettingsButton({ onClick, active = false, variant = 'icon', showLabel = true }: Props) {
  if (variant === 'side') {
    return (
      <ButtonBase
        type="button"
        className={active ? 'hub-side-btn is-active' : 'hub-side-btn'}
        onClick={onClick}
        aria-label="Settings"
        aria-current={active ? 'page' : undefined}
        sx={{ borderRadius: '12px' }}
      >
        <Settings size={19} aria-hidden="true" />
        {showLabel && <span>settings</span>}
      </ButtonBase>
    )
  }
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
