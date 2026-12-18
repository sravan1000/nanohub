import { Component, type ErrorInfo, type ReactNode } from 'react'
import { Button } from '@mui/material'
import { ArrowRight, RotateCcw } from 'lucide-react'
import ActionBar from './ActionBar'
import { PageContainer, PageHeader, SurfaceCard } from './Surface'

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
      <PageContainer className="model-gate">
        <SurfaceCard className="model-gate-panel" role="alert">
          <PageHeader
            kicker="something broke"
            headingAs="h1"
            title="this view couldn’t open"
            subtitle="sorry — something went wrong showing this page. your notes, chats and recordings are still saved on this device."
          />
          <ActionBar>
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
          </ActionBar>
        </SurfaceCard>
      </PageContainer>
    )
  }
}

export default ErrorBoundary
