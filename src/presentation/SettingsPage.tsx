import { useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Button, CircularProgress, MenuItem, TextField } from '@mui/material'
import { ArrowRight, Bell, Bot, Check, Compass, Cpu, Database, Download, Ear, Feather, Globe, Mic, PanelBottom, PanelLeft, PanelRight, RefreshCw, Settings, ShieldCheck, Smartphone, Sparkles, Sun, WifiOff, X, type LucideIcon } from 'lucide-react'
import AppTabs from './components/AppTabs'
import { useAutoListen } from './components/AutoListenProvider'
import MeterBar from './components/MeterBar'
import OptionSelector from './components/OptionSelector'
import { PageContainer, PageHeader, SurfaceCard } from './components/Surface'
import { getContainer } from '../application/container'
import { AUTO_STOP_OPTIONS } from '../application/hooks/speechCore'
import type { InstallPromptState } from '../application/hooks/useInstallPrompt'
import { useTheme } from './components/ThemeProvider'
import { useToast } from './components/Toast'
import { modelTitle } from '../domain/entities/Models'
import { detectBrowserProfile } from '../domain/services/browserDetect'
import type { ThemePreference as AppearancePreference } from '../domain/ports/IThemePreferences'
import type { NavPosition } from '../domain/ports/INavPreferences'
import { formatStorageBytes, summarizeStorageUsage } from '../domain/services/storageUsage'

interface Props {
  onOpenApps: () => void
  onModelSelected: (id: string) => void
  navPosition: NavPosition
  onNavPositionChange: (pos: NavPosition) => void
  installState?: InstallPromptState
}

const NAV_OPTIONS: Array<{ id: NavPosition; label: string; desc: string; icon: LucideIcon }> = [
  { id: 'left', label: 'left sidebar', desc: 'left rail on desktop · left drawer on phone', icon: PanelLeft },
  { id: 'right', label: 'right sidebar', desc: 'right rail on desktop · right drawer on phone', icon: PanelRight },
  { id: 'bottom', label: 'bottom bar', desc: 'bar along the bottom · more sheet on phone', icon: PanelBottom },
]

const THEME_OPTIONS: Array<{ id: AppearancePreference; label: string; desc: string; swatch: string }> = [
  { id: 'light', label: 'light', desc: 'bright & calm', swatch: 'theme-swatch-light' },
  { id: 'dark', label: 'dark', desc: 'easy at night', swatch: 'theme-swatch-dark' },
  { id: 'system', label: 'system', desc: 'follows your device', swatch: 'theme-swatch-system' },
]

const MODEL_ICONS: Record<string, LucideIcon> = {
  'gemini-nano': Sparkles,
  'edge-phi': Globe,
  'firefox-ai': Compass,
  'smollm2-360m': Smartphone,
  'qwen2.5-0.5b': Smartphone,
  'qwen2.5-1.5b': Bot,
  'offline-basics': Feather,
}

function loadStorageUsage() {
  try {
    return getContainer().storageUsage.usage()
  } catch {
    return []
  }
}

function loadSelectedModel(): string | null {
  try {
    return getContainer().modelService.getSelectedModelId()
  } catch {
    return null
  }
}

export default function SettingsPage({ onOpenApps, onModelSelected, navPosition, onNavPositionChange, installState }: Props) {
  const reduced = useReducedMotion()
  const { preference, resolved, setPreference } = useTheme()
  const { notify } = useToast()
  const autoCtx = useAutoListen()
  const [selectedModelId, setSelectedModelId] = useState<string | null>(loadSelectedModel)
  const [testingId, setTestingId] = useState<string | null>(null)
  const [results, setResults] = useState<Record<string, { ok: boolean; detail: string }>>({})
  const [section, setSection] = useState<'appearance' | 'model' | 'auto-listen' | 'storage'>(() => (loadSelectedModel() ? 'appearance' : 'model'))
  const [storageEntries] = useState(loadStorageUsage)

  const models = (() => {
    try {
      return getContainer().modelService.listModels()
    } catch {
      return []
    }
  })()

  const handleTest = async (id: string) => {
    // The selected model's button is a status marker, not a re-test
    // trigger: re-probing it could only fail transiently and leave a red
    // failure line under a tile that is still (correctly) selected.
    if (testingId || id === selectedModelId) return
    setTestingId(id)
    notify('info', `testing ${modelTitle(id)}…`)
    try {
      const svc = getContainer().modelService
      const res = await svc.testAndSelect(id, (detail) => {
        setResults((prev) => ({ ...prev, [id]: { ok: false, detail } }))
      })
      setResults((prev) => ({ ...prev, [id]: { ok: res.ok, detail: res.detail } }))
      if (res.selectedModelId) {
        setSelectedModelId(res.selectedModelId)
        onModelSelected(res.selectedModelId)
      }
      if (res.ok) {
        notify('created', res.selectedModelId === id ? `${modelTitle(id)} selected — your apps will use it.` : res.detail)
      } else {
        notify('error', res.detail)
      }
    } catch {
      const detail = 'that test could not run. try again.'
      setResults((prev) => ({ ...prev, [id]: { ok: false, detail } }))
      notify('error', detail)
    } finally {
      setTestingId(null)
    }
  }

  const selectedTitle = modelTitle(selectedModelId)
  const browserProfile = detectBrowserProfile()
  const { totalBytes, percent } = summarizeStorageUsage(storageEntries)

  return (
    <motion.div
      className="settings-page"
      initial={reduced ? false : { opacity: 1, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
    >
      <PageContainer>
        <AppTabs
          ariaLabel="Settings sections"
          storageId="settings"
          layoutClassName="settings-layout"
          title="settings"
          subtitle="appearance, model, and storage on this device."
          icon={<Settings size={18} aria-hidden="true" />}
          value={section}
          onChange={(id) => setSection(id as 'appearance' | 'model' | 'auto-listen' | 'storage')}
          tabs={[
            { id: 'appearance', label: 'appearance', icon: Sun },
            {
              id: 'model',
              label: 'model',
              icon: Cpu,
              badge: selectedModelId ? <Check size={14} aria-hidden="true" /> : undefined,
            },
            {
              id: 'auto-listen',
              label: 'auto-listen',
              icon: Ear,
              badge: autoCtx?.autoListen ? <Check size={14} aria-hidden="true" /> : undefined,
            },
            { id: 'storage', label: 'storage', icon: Database },
          ]}
        >
          {section === 'appearance' && (
            <div className="tab-panel" id="settings-panel-appearance" role="tabpanel" aria-labelledby="settings-tab-appearance">
              <SurfaceCard className="bo-panel">
                <PageHeader
                  title="appearance"
                  subtitle="just for this device — applies to the hub and every app."
                />
                <OptionSelector
                  ariaLabel="Theme"
                  value={preference}
                  onChange={setPreference}
                  options={THEME_OPTIONS.map((opt) => ({
                    id: opt.id,
                    label: opt.label,
                    desc: opt.desc,
                    leading: <span className={`theme-swatch ${opt.swatch}`} aria-hidden="true" />,
                  }))}
                />
                <p className="g-label" id="settings-nav-label" style={{ marginTop: 24 }}>navigation bar</p>
                <OptionSelector
                  ariaLabelledBy="settings-nav-label"
                  value={navPosition}
                  onChange={onNavPositionChange}
                  options={NAV_OPTIONS.map((opt) => {
                    const Icon = opt.icon
                    return {
                      id: opt.id,
                      label: opt.label,
                      desc: opt.desc,
                      leading: <span className="nav-opt-icon" aria-hidden="true"><Icon size={19} /></span>,
                    }
                  })}
                />
                <p className="muted tiny settings-note">
                  {preference === 'system'
                    ? `following your device — now showing ${resolved}. saved on this device.`
                    : 'saved on this device.'}
                </p>

                {installState && (
                  <SurfaceCard inset className="install-card pwa-card" style={{ marginTop: 24 }}>
                    <div className="install-card-head">
                      <div className="install-card-body">
                        <p className="g-label" style={{ margin: '0 0 4px' }}>install &amp; background</p>
                        <p className="muted small" style={{ margin: 0 }}>
                          {installState.isInstalled
                            ? 'nano hub is installed on this device and opens in its own window.'
                            : installState.canInstall
                              ? 'add nano hub to your desktop or home screen for full-screen access and smoother background recording.'
                              : installState.hint === 'ios-safari'
                                ? 'in safari, tap share, then choose "add to home screen".'
                                : 'open your browser menu and choose "install app" or "add to dock / home screen".'}
                        </p>
                      </div>
                      {installState.isInstalled ? (
                        <span className="pill pill-soft" aria-label="Installed">
                          <Check size={14} aria-hidden="true" /> installed
                        </span>
                      ) : installState.canInstall ? (
                        <Button
                          type="button"
                          variant="contained"
                          onClick={async () => {
                            const outcome = await installState.promptInstall()
                            if (outcome === 'accepted') notify('created', 'nano hub installed — open it anytime from your apps.')
                          }}
                          startIcon={<Download size={16} aria-hidden="true" />}
                          sx={{ flexShrink: 0 }}
                        >
                          install app
                        </Button>
                      ) : null}
                    </div>

                    <div className="pwa-status-grid">
                      <div className="pwa-status-row">
                        <span className="small muted">
                          {installState.isOnline ? 'network' : 'network (offline)'}
                        </span>
                        <span className="pill pill-soft">
                          {installState.isOnline
                            ? <><Check size={13} aria-hidden="true" /> {installState.offlineReady ? 'offline ready' : 'online'}</>
                            : <><WifiOff size={13} aria-hidden="true" /> offline</>}
                        </span>
                      </div>

                      <div className="pwa-status-row">
                        <span className="small muted">storage protection</span>
                        {installState.persistentStorage === 'granted' ? (
                          <span className="pill pill-soft"><ShieldCheck size={13} aria-hidden="true" /> protected</span>
                        ) : installState.persistentStorage === 'unsupported' ? (
                          <span className="tiny muted">managed by browser</span>
                        ) : (
                          <Button
                            type="button"
                            variant="text"
                            size="small"
                            className="g-btn g-btn-text"
                            onClick={async () => {
                              const ok = await installState.requestPersistentStorage()
                              notify(ok ? 'created' : 'info', ok ? 'storage protected from cleanup' : 'browser kept standard storage policy')
                            }}
                          >
                            Protect storage
                          </Button>
                        )}
                      </div>

                      <div className="pwa-status-row">
                        <span className="small muted">meeting alerts</span>
                        {installState.notificationPermission === 'granted' ? (
                          <span className="pill pill-soft"><Bell size={13} aria-hidden="true" /> allowed</span>
                        ) : installState.notificationPermission === 'denied' ? (
                          <span className="tiny muted">blocked in browser</span>
                        ) : installState.notificationPermission === 'unsupported' ? (
                          <span className="tiny muted">not supported here</span>
                        ) : (
                          <Button
                            type="button"
                            variant="text"
                            size="small"
                            className="g-btn g-btn-text"
                            onClick={async () => {
                              const perm = await installState.requestNotifications()
                              if (perm === 'granted') notify('created', 'meeting alerts enabled')
                              else if (perm === 'denied') notify('info', 'alerts stay off — you can allow them in site settings')
                            }}
                          >
                            Enable alerts
                          </Button>
                        )}
                      </div>

                      <div className="pwa-status-row">
                        <span className="small muted">app updates</span>
                        {installState.updateAvailable ? (
                          <Button
                            type="button"
                            variant="contained"
                            size="small"
                            startIcon={<RefreshCw size={14} aria-hidden="true" />}
                            onClick={installState.applyUpdate}
                          >
                            Reload to update
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            variant="text"
                            size="small"
                            className="g-btn g-btn-text"
                            onClick={async () => {
                              const found = await installState.checkForUpdates()
                              notify('info', found ? 'new version ready — reload to update' : 'you are on the latest version')
                            }}
                          >
                            Check for updates
                          </Button>
                        )}
                      </div>
                    </div>
                  </SurfaceCard>
                )}
              </SurfaceCard>
            </div>
          )}

          {section === 'model' && (
            <div className="tab-panel" id="settings-panel-model" role="tabpanel" aria-labelledby="settings-tab-model">
              <SurfaceCard className="bo-panel">
                <PageHeader
                  title="model"
                  subtitle="your apps think with the model you pick. test one once — only a passing test selects it."
                />
                <SurfaceCard inset className="model-browser-note" style={{ marginBottom: 16 }}>
                  <p className="small" style={{ margin: 0 }}>
                    <strong>{browserProfile.label}:</strong> {browserProfile.note}
                  </p>
                </SurfaceCard>
                <div className="model-list">
                  {models.map((m) => {
                    const Icon = MODEL_ICONS[m.id] ?? Cpu
                    const isSelected = selectedModelId === m.id
                    const isTesting = testingId === m.id
                    const isRecommended = browserProfile.recommendedModelIds.includes(m.id)
                    const result = results[m.id]
                    return (
                      <div key={m.id} className={`${isSelected ? 'model-card is-selected' : 'model-card'}${isRecommended && !isSelected ? ' is-recommended' : ''}`}>
                        <span className="app-icon model-icon" aria-hidden="true"><Icon size={19} /></span>
                        <div className="flex-1 model-card-body">
                          <div className="model-card-top">
                            <strong>{m.title}</strong>
                            <span className="model-badges">
                              {isRecommended && <span className="pill pill-soft model-badge-rec">recommended</span>}
                              {m.sizeHint && <span className="pill pill-soft model-badge">{m.sizeHint}</span>}
                              {m.badges?.map((b) => (
                                <span key={b} className="pill pill-soft model-badge">{b}</span>
                              ))}
                            </span>
                          </div>
                          <p className="model-desc">{m.desc}</p>
                          {result && (
                            <p className={result.ok ? 'model-result ok' : isTesting ? 'model-result pending' : 'model-result fail'} role="status">
                              {result.ok ? (
                                <Check size={14} aria-hidden="true" />
                              ) : isTesting ? (
                                <CircularProgress size={14} color="inherit" aria-hidden="true" />
                              ) : (
                                <X size={14} aria-hidden="true" />
                              )}
                              <span>{result.detail}</span>
                            </p>
                          )}
                        </div>
                        <Button
                          type="button"
                          variant={isSelected ? 'contained' : 'outlined'}
                          color={isSelected ? 'success' : 'primary'}
                          className="model-test-btn"
                          onClick={() => void handleTest(m.id)}
                          disabled={testingId !== null || isSelected}
                          aria-label={isSelected ? `${m.title} selected` : `Select ${m.title}`}
                          sx={isSelected ? { '&.Mui-disabled': { bgcolor: 'success.main', color: 'success.contrastText', opacity: 1 } } : undefined}
                        >
                          {isTesting ? (
                            <><CircularProgress size={15} color="inherit" sx={{ mr: 0.75 }} aria-hidden="true" />Processing…</>
                          ) : isSelected ? (
                            <><Check size={15} style={{ marginRight: 6 }} aria-hidden="true" />Selected</>
                          ) : (
                            'Select'
                          )}
                        </Button>
                      </div>
                    )
                  })}
                </div>
                {selectedTitle && (
                  <SurfaceCard inset className="model-ready">
                    <p className="small">
                      <strong>{selectedTitle}</strong> is your model — your apps are ready.
                    </p>
                    <Button variant="contained" onClick={onOpenApps} endIcon={<ArrowRight size={15} aria-hidden="true" />}>
                      go to your apps
                    </Button>
                  </SurfaceCard>
                )}
              </SurfaceCard>
            </div>
          )}

          {section === 'auto-listen' && (
            <div className="tab-panel" id="settings-panel-auto-listen" role="tabpanel" aria-labelledby="settings-tab-auto-listen">
              <SurfaceCard className="bo-panel">
                <PageHeader
                  title="auto-listen"
                  subtitle="keep nano hub open or installed — when you start talking anywhere in the app, it warns you for 10 seconds, then transcribes and auto-saves your notes."
                  actions={autoCtx && (
                    <Button
                      type="button"
                      variant={autoCtx.autoListen ? 'contained' : 'outlined'}
                      color={autoCtx.autoListen ? 'success' : 'primary'}
                      onClick={() => void autoCtx.setAutoListen(!autoCtx.autoListen)}
                      aria-pressed={autoCtx.autoListen}
                      startIcon={<Ear size={16} aria-hidden="true" />}
                    >
                      {autoCtx.autoListen ? 'Turn off' : 'Turn on'}
                    </Button>
                  )}
                />

                {!autoCtx ? (
                  <p className="muted small">open summary to manage auto-listen settings.</p>
                ) : (
                  <>
                    <SurfaceCard inset className="autolisten-checklist">
                      <p className="g-label" style={{ margin: '0 0 10px' }}>setup checklist (what to do)</p>

                      <div className="autolisten-step">
                        <div className="autolisten-step-body">
                          <strong>1. allow microphone access</strong>
                          <p className="muted small" style={{ margin: '2px 0 0' }}>
                            {autoCtx.micPermission === 'granted'
                              ? 'done — nano hub can listen for when you start speaking.'
                              : autoCtx.micPermission === 'denied'
                                ? 'blocked — click the lock/tune icon in your address bar (or App Info → Permissions → Microphone on your phone), set Microphone to Allow, then reload.'
                                : autoCtx.micPermission === 'unsupported'
                                  ? 'microphone access is not available in this browser.'
                                  : 'tap Allow microphone so your browser grants permission once.'}
                          </p>
                        </div>
                        {autoCtx.micPermission === 'granted' ? (
                          <span className="pill pill-soft"><Check size={14} aria-hidden="true" /> allowed</span>
                        ) : autoCtx.micPermission === 'unsupported' ? (
                          <span className="tiny muted">unavailable</span>
                        ) : (
                          <Button
                            type="button"
                            variant="contained"
                            size="small"
                            startIcon={<Mic size={15} aria-hidden="true" />}
                            onClick={async () => {
                              const next = await autoCtx.requestMicrophone()
                              if (next === 'granted') notify('created', 'microphone allowed — you can turn on auto-listen.')
                              else if (next === 'denied') notify('error', 'microphone is still blocked — allow it in site/app permissions.')
                            }}
                          >
                            Allow microphone
                          </Button>
                        )}
                      </div>

                      {installState && (
                        <div className="autolisten-step">
                          <div className="autolisten-step-body">
                            <strong>2. allow notifications</strong>
                            <p className="muted small" style={{ margin: '2px 0 0' }}>
                              {installState.notificationPermission === 'granted'
                                ? 'done — you will get a "Voice detected — starting in 10s" alert even if the window is minimized.'
                                : installState.notificationPermission === 'denied'
                                  ? 'blocked — allow Notifications in site/app settings if you want background pop-ups.'
                                  : installState.notificationPermission === 'unsupported'
                                    ? 'notifications are not supported here; you will still see the in-app banner.'
                                    : 'recommended so you see the 10-second countdown even when working in another app.'}
                            </p>
                          </div>
                          {installState.notificationPermission === 'granted' ? (
                            <span className="pill pill-soft"><Bell size={14} aria-hidden="true" /> allowed</span>
                          ) : installState.notificationPermission === 'denied' || installState.notificationPermission === 'unsupported' ? (
                            <span className="tiny muted">{installState.notificationPermission === 'denied' ? 'blocked' : 'optional'}</span>
                          ) : (
                            <Button
                              type="button"
                              variant="outlined"
                              size="small"
                              startIcon={<Bell size={15} aria-hidden="true" />}
                              onClick={async () => {
                                const perm = await installState.requestNotifications()
                                if (perm === 'granted') notify('created', 'notifications enabled for voice alerts.')
                              }}
                            >
                              Allow notifications
                            </Button>
                          )}
                        </div>
                      )}

                      <div className="autolisten-step">
                        <div className="autolisten-step-body">
                          <strong>3. browser speech engine</strong>
                          <p className="muted small" style={{ margin: '2px 0 0' }}>
                            {autoCtx.supported
                              ? 'ready — this browser supports continuous voice transcription.'
                              : 'not available in this browser. open nano hub in chrome or edge to use auto-listen.'}
                          </p>
                        </div>
                        <span className="pill pill-soft">
                          {autoCtx.supported ? <><Check size={14} aria-hidden="true" /> ready</> : <><X size={14} aria-hidden="true" /> unsupported</>}
                        </span>
                      </div>
                    </SurfaceCard>

                    <div className="autolisten-controls">
                      <label className="summary-auto-check">
                        <input
                          type="checkbox"
                          checked={autoCtx.autoStartOnTimer}
                          onChange={(e) => autoCtx.setAutoStartOnTimer(e.target.checked)}
                        />
                        <span className="small">auto-start transcription when the 10s countdown finishes (default on)</span>
                      </label>

                      <TextField
                        id="settings-silence-select"
                        select
                        size="small"
                        label="auto-save after quiet pause"
                        value={String(autoCtx.silenceTimeoutMs)}
                        onChange={(e) => autoCtx.setSilenceTimeoutMs(Number(e.target.value))}
                        style={{ minWidth: 200 }}
                      >
                        {AUTO_STOP_OPTIONS.map((opt) => (
                          <MenuItem key={opt.ms} value={String(opt.ms)}>{opt.label}</MenuItem>
                        ))}
                      </TextField>
                    </div>

                    <SurfaceCard inset className="autolisten-how">
                      <p className="g-label" style={{ margin: '0 0 6px' }}>how it works</p>
                      <ol className="autolisten-how-list small muted">
                        <li>Keep nano hub open (in its installed app window or browser tab).</li>
                        <li>Start speaking normally. After a few words, you get a <strong>&ldquo;voice detected — starting transcription in 10s&rdquo;</strong> banner and notification.</li>
                        <li>Say <strong>&ldquo;don&apos;t do it&rdquo;</strong> or tap <strong>Don&apos;t do it</strong> to stop. Otherwise it transcribes automatically and saves a summarized note after your quiet pause.</li>
                      </ol>
                    </SurfaceCard>
                  </>
                )}
              </SurfaceCard>
            </div>
          )}

          {section === 'storage' && (
            <div className="tab-panel" id="settings-panel-storage" role="tabpanel" aria-labelledby="settings-tab-storage">
              <SurfaceCard className="bo-panel">
                <PageHeader
                  title="storage"
                  subtitle="everything you save lives on this device, in this browser."
                />
                <MeterBar
                  label="your saved items"
                  pct={percent}
                  valueLabel={`${percent}%`}
                  ariaLabel={`your saved items use about ${formatStorageBytes(totalBytes)}, ${percent} percent of the roughly 5 MB this browser allows`}
                />
                <SurfaceCard inset className="stats-bars" style={{ marginTop: 14 }}>
                  {storageEntries.map((e) => {
                    const pct = totalBytes > 0 ? Math.max(1, Math.round((e.bytes / totalBytes) * 100)) : 0
                    return (
                      <MeterBar
                        key={e.id}
                        label={e.label}
                        pct={pct}
                        valueLabel={formatStorageBytes(e.bytes)}
                        ariaLabel={`${e.label}: about ${formatStorageBytes(e.bytes)}`}
                      />
                    )
                  })}
                </SurfaceCard>
                <p className="muted tiny settings-note">
                  {percent >= 80
                    ? 'getting full — export or delete older items soon so saving keeps working.'
                    : 'sizes are approximate. if saving ever says storage is full, export older items there first.'}
                </p>
              </SurfaceCard>
            </div>
          )}
        </AppTabs>
      </PageContainer>
    </motion.div>
  )
}
