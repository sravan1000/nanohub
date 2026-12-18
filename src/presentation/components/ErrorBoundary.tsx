import { Component, type ErrorInfo, type ReactNode } from 'react'
import { Box, Button, Paper, Typography } from '@mui/material'
import { ArrowRight, RotateCcw } from 'lucide-react'

interface Props {
  children: ReactNode
  /** Leave the broken view for the hub; the boundary resets itself too. */
  onBackToHub?: () => void
  /** When this value changes, a caught error clears (e.g. the current view). */
  resetKey?: string
}

interface State {
  error: Error | null
}

/**
 * CRIT-001 — one boundary at the shell so a render throw in any view shows a
 * calm recovery panel instead of white-screening the whole hub. The global
 * nav lives outside the boundary, so home/settings/apps stay reachable.
 * User data is untouched by a render failure: storage is never written here.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('ErrorBoundary caught a render error', error, info.componentStack)
  }

  componentDidUpdate(prevProps: Props): void {
    if (this.state.error && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ error: null })
    }
  }

  private handleBackToHub = (): void => {
    this.setState({ error: null })
    this.props.onBackToHub?.()
  }

  render(): ReactNode {
    if (!this.state.error) return this.props.children
    return (
      <div className="home model-gate" style={{ paddingTop: 36 }}>
        <Paper variant="outlined" elevation={0} className="model-gate-panel g-panel" sx={{ borderRadius: '20px' }} role="alert">
          <p className="hub-kicker" style={{ marginBottom: 14 }}>something broke</p>
          <Typography component="h1" sx={{ fontFamily: "'Fraunces', Georgia, serif", fontSize: 'clamp(30px, 6vw, 40px)', fontWeight: 500, letterSpacing: '-0.015em', lineHeight: 1.15, mb: 1.75 }}>
            this view couldn’t open
          </Typography>
          <Typography color="text.secondary" sx={{ fontSize: 16, lineHeight: 1.65, mb: 3.5, maxWidth: 480 }}>
            sorry — something went wrong showing this page. your notes, chats and recordings are still saved on this device.
          </Typography>
          <Box sx={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <Button
              variant="contained"
              size="large"
              onClick={() => window.location.reload()}
              startIcon={<RotateCcw size={16} aria-hidden="true" />}
            >
              reload the app
            </Button>
            <Button variant="outlined" size="large" onClick={this.handleBackToHub} endIcon={<ArrowRight size={16} aria-hidden="true" />}>
              back to hub
            </Button>
          </Box>
        </Paper>
      </div>
    )
  }
}

export default ErrorBoundary
