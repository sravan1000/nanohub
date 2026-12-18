import { useEffect, useRef, type ReactNode } from 'react'
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from '@mui/material'

interface ConfirmDialogProps {
  open: boolean
  title: string
  description: ReactNode
  confirmLabel: string
  cancelLabel?: string
  destructive?: boolean
  onConfirm: () => void
  onCancel: () => void
  titleId?: string
  triggerRef?: React.RefObject<HTMLElement | null>
}

/**
 * Shared confirmation dialog for destructive batch actions across NoteBook,
 * NanoChat, and NanoSummary.
 */
export default function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'cancel',
  destructive = true,
  onConfirm,
  onCancel,
  titleId,
  triggerRef,
}: ConfirmDialogProps) {
  const cancelBtnRef = useRef<HTMLButtonElement | null>(null)
  const wasOpen = useRef(false)

  useEffect(() => {
    if (open) {
      wasOpen.current = true
      window.setTimeout(() => cancelBtnRef.current?.focus(), 0)
    } else if (wasOpen.current) {
      wasOpen.current = false
      triggerRef?.current?.focus()
    }
  }, [open, triggerRef])

  return (
    <Dialog
      open={open}
      onClose={onCancel}
      aria-labelledby={titleId}
      aria-label={titleId ? undefined : title}
      fullWidth
      maxWidth="xs"
    >
      <DialogTitle id={titleId} sx={{ fontFamily: 'var(--serif)', fontWeight: 540 }}>
        {title}
      </DialogTitle>
      <DialogContent>
        <Typography color="text.secondary" variant="body2" sx={{ lineHeight: 1.6 }}>
          {description}
        </Typography>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button ref={cancelBtnRef} variant="outlined" onClick={onCancel}>
          {cancelLabel}
        </Button>
        <Button
          variant="contained"
          color={destructive ? 'error' : 'primary'}
          onClick={onConfirm}
        >
          {confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
