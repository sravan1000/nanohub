import { Button } from '@mui/material'
import { useNanoStatus } from '../../application/hooks/useNanoStatus'

interface Props { compact?: boolean }

export default function NanoStatus({ compact = false }: Props) {
  const { status, downloading, sessionReady, activate } = useNanoStatus()

  const dotColor: Record<string, string> = {
    available: '#10b981',
    downloadable: '#f59e0b',
    downloading: '#3b82f6',
    checking: '#94a3b8',
    unsupported: '#ef4444',
    unavailable: '#78716c',
    error: '#ef4444',
  }

  const color = dotColor[status.state] || '#94a3b8'

  if (compact) {
    return (
      <div className="nano-pill">
        <span className="dot" style={{ background: color }} />
        <span>Nano: <strong>{status.state}</strong></span>
      </div>
    )
  }

  return (
    <div className="nano-card">
      <div className="nano-head">
        <span className="dot" style={{ background: color }} />
        <div>
          <strong>On-device Gemini Nano</strong>
          <div className="muted">Chrome Built-in AI • Runs locally in your browser • No API key</div>
        </div>
        <span className={`badge badge-${status.state}`}>{status.state}</span>
      </div>
      <p className="nano-msg">{status.message}</p>
      {status.api && <p className="muted small">API: {status.api} • Detected at {new Date().toLocaleTimeString()}</p>}
      <div className="nano-actions">
        {status.state === 'downloadable' && (
          <Button variant="contained" onClick={activate} disabled={downloading}>
            {downloading ? 'Downloading Model...' : 'Download / Activate Nano'}
          </Button>
        )}
        {status.state === 'available' && !sessionReady && (
          <Button variant="outlined" onClick={activate} disabled={downloading}>
            {downloading ? 'Starting...' : 'Test Session'}
          </Button>
        )}
        {(status.state === 'unsupported' || status.state === 'unavailable') && (
          <details className="help-details">
            <summary>How to enable Nano?</summary>
            <div className="help-body">
              <p>1. Update Chrome to latest (127+)</p>
              <p>2. Visit <code>chrome://flags/#optimization-guide-on-device-model</code> → Enable BypassPerfRequirement + Enable</p>
              <p>3. Restart Chrome, open <code>chrome://on-device-internals/</code></p>
              <p>4. Or use Chrome Canary: <a href="https://developer.chrome.com/docs/ai/built-in" target="_blank" rel="noreferrer">docs</a></p>
              <p className="muted">Until enabled, the hub falls back to local keyword search - journal still works, summaries are local.</p>
            </div>
          </details>
        )}
        {sessionReady && <span className="ok">✓ Session created successfully</span>}
      </div>
    </div>
  )
}
