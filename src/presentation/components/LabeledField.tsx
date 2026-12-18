import type { ReactNode } from 'react'
import { Button, TextField, type TextFieldProps } from '@mui/material'

interface LabeledFieldProps extends Omit<TextFieldProps, 'label'> {
  id: string
  label: string
  hint?: ReactNode
}

/**
 * Shared labelled form field used across NoteBook, NanoSummary, and NanoChat
 * so every screen shares identical label spacing, typography, and hints.
 */
export function LabeledField({ id, label, hint, sx, ...rest }: LabeledFieldProps) {
  return (
    <div className="ui-field">
      <label className="g-label" htmlFor={id}>
        {label}
      </label>
      <TextField id={id} fullWidth sx={sx} {...rest} />
      {hint && <p className="muted tiny ui-field-hint">{hint}</p>}
    </div>
  )
}

interface InlineRenameFormProps {
  value: string
  onChange: (value: string) => void
  onSave: () => void
  onCancel: () => void
  ariaLabel: string
}

/**
 * Shared inline row rename editor used identically in NanoChat (chats) and
 * NanoSummary (saved recordings).
 */
export function InlineRenameForm({ value, onChange, onSave, onCancel, ariaLabel }: InlineRenameFormProps) {
  return (
    <div className="ui-inline-rename">
      <TextField
        fullWidth
        size="small"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') onSave()
          if (e.key === 'Escape') onCancel()
        }}
        autoFocus
        slotProps={{ input: { 'aria-label': ariaLabel } }}
      />
      <div className="ui-inline-rename-actions">
        <Button variant="contained" size="small" onClick={onSave}>
          Save
        </Button>
        <Button variant="text" size="small" className="g-btn g-btn-text g-btn-small" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  )
}
