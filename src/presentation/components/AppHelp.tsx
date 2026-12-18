import { useState } from 'react'
import { Dialog, DialogContent, DialogTitle, IconButton, List, ListItem, ListItemText, Typography } from '@mui/material'
import { X } from 'lucide-react'
import type { AppInfo } from '../../domain/entities/AppConfig'
import AppIcon from './AppIcon'

interface Props {
  app: AppInfo
}

export default function AppHelp({ app }: Props) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <IconButton
        className="g-info"
        onClick={() => setOpen(true)}
        title={`About ${app.title}`}
        aria-label={`About ${app.title}`}
        aria-haspopup="dialog"
        sx={{ width: 40, height: 40, bgcolor: 'transparent', borderRadius: '12px', fontStyle: 'italic', fontWeight: 800, fontSize: 17, color: 'text.secondary', '&:hover': { bgcolor: 'action.hover', color: 'text.primary' } }}
      >
        i
      </IconButton>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        aria-label={`About ${app.title}`}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, pb: 1 }}>
          <span className="app-icon small-icon"><AppIcon id={app.id} fallback={app.icon} /></span>
          <span style={{ flex: 1, minWidth: 0 }}>
            <Typography variant="h6" component="span" sx={{ display: 'block', fontWeight: 700, lineHeight: 1.3 }}>
              {app.title}
            </Typography>
            <Typography variant="body2" color="text.secondary" component="span" sx={{ display: 'block' }}>
              made for you
            </Typography>
          </span>
          <IconButton onClick={() => setOpen(false)} aria-label="Close" size="small">
            <X size={18} aria-hidden="true" />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <Typography variant="body1" sx={{ lineHeight: 1.6, mb: 1.5 }}>{app.desc}</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{app.why}</Typography>
          <List dense disablePadding sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <ListItem sx={{ bgcolor: 'action.hover', borderRadius: '12px', border: '1px solid', borderColor: 'divider' }}>
              <ListItemText primary={<><strong>Private by design</strong> — nothing leaves this browser, stored only in localStorage.</>} />
            </ListItem>
            <ListItem sx={{ bgcolor: 'action.hover', borderRadius: '12px', border: '1px solid', borderColor: 'divider' }}>
              <ListItemText primary={<><strong>Runs without a connection</strong> — your replies are generated right here in your browser, never sent to a server.</>} />
            </ListItem>
            <ListItem sx={{ bgcolor: 'action.hover', borderRadius: '12px', border: '1px solid', borderColor: 'divider' }}>
              <ListItemText primary="Free open model — no license, no key needed." />
            </ListItem>
          </List>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>
            No account, no tracking. Tap ← to exit.
          </Typography>
        </DialogContent>
      </Dialog>
    </>
  )
}
