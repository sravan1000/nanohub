import { useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Button, ButtonBase, CircularProgress } from '@mui/material'
import { ArrowRight, Check, Cpu, Database, Feather, PanelBottom, PanelLeft, PanelLeftClose, PanelLeftOpen, PanelRight, Sparkles, Sun, X, type LucideIcon } from 'lucide-react'
import { useRailCollapsed } from './components/AppTabs'
import { getContainer } from '../application/container'
import { useTheme } from './components/ThemeProvider'
import { useToast } from './components/Toast'
import { modelTitle } from '../domain/entities/Models'
import type { ThemePreference as AppearancePreference } from '../domain/ports/IThemePreferences'
import type { NavPosition } from '../domain/ports/INavPreferences'
import { formatStorageBytes, summarizeStorageUsage } from '../domain/services/storageUsage'

interface Props {
  onOpenApps: () => void
  onModelSelected: (id: string) => void
  navPosition: NavPosition
  onNavPositionChange: (pos: NavPosition) => void
}

const NAV_OPTIONS: Array<{ id: NavPosition; label: string; desc: string; icon: LucideIcon }> = [
  { id: 'left', label: 'left sidebar', desc: 'nav stays on the left', icon: PanelLeft },
  { id: 'right', label: 'right sidebar', desc: 'nav stays on the right', icon: PanelRight },
  { id: 'bottom', label: 'bottom bar', desc: 'nav along the bottom', icon: PanelBottom },
]

const THEME_OPTIONS: Array<{ id: AppearancePreference; label: string; desc: string; swatch: string }> = [
  { id: 'light', label: 'light', desc: 'bright & calm', swatch: 'theme-swatch-light' },
  { id: 'dark', label: 'dark', desc: 'easy at night', swatch: 'theme-swatch-dark' },
  { id: 'system', label: 'system', desc: 'follows your device', swatch: 'theme-swatch-system' },
]

const MODEL_ICONS: Record<string, LucideIcon> = {
  'gemini-nano': Sparkles,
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

export default function SettingsPage({ onOpenApps, onModelSelected, navPosition, onNavPositionChange }: Props) {
  const reduced = useReducedMotion()
  const { preference, resolved, setPreference } = useTheme()
  const { notify } = useToast()
  const [selectedModelId, setSelectedModelId] = useState<string | null>(loadSelectedModel)
  const [testingId, setTestingId] = useState<string | null>(null)
  const [results, setResults] = useState<Record<string, { ok: boolean; detail: string }>>({})
  // Left-nav sections: appearance / model. First-time visitors (no model
  // picked yet) land on model — that is why they came.
  const [section, setSection] = useState<'appearance' | 'model' | 'storage'>(() => (loadSelectedModel() ? 'appearance' : 'model'))
  const [storageEntries] = useState(loadStorageUsage)

  const models = (() => {
    try {
      return getContainer().modelService.listModels()
    } catch {
      return []
    }
  })()

  // Select = test once, then select on pass. Every stage announces
  // itself: info toast while processing, success toast when selected,
  // error toast (with the reason) when it does not pass.
  const handleTest = async (id: string) => {
    if (testingId) return
    setTestingId(id)
    notify('info', `testing ${modelTitle(id)}…`)
    try {
      const svc = getContainer().modelService
      const res = await svc.testAndSelect(id)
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

  // CRIT-102 — settings shares the app rails' landing behaviours via
  // the same hook/effect grammar: session collapse (AppTabs module
  // state) + panel-top/active-tab-reveal on section change. (Full
  // AppTabs adoption rejected: TabDef can't express the model tab's
  // selected-model check badge; behaviors shared instead.)
  const [railCollapsed, toggleRailCollapsed] = useRailCollapsed()
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const behavior: ScrollBehavior = reduce ? 'auto' : 'smooth'
    document.getElementById(`settings-tab-${section}`)?.scrollIntoView?.({ behavior, inline: 'nearest', block: 'nearest' })
    document.getElementById(`settings-panel-${section}`)?.scrollIntoView?.({ behavior, block: 'start' })
  }, [section])

  // Same rail keyboard pattern as the apps: arrows move focus only.
  const tabBtnRefs = useRef<Array<HTMLButtonElement | null>>([])
  const onTabKeyDown = (e: React.KeyboardEvent, i: number) => {
    let j = -1
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') j = (i + 1) % 3
    if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') j = (i - 1 + 3) % 3
    if (j >= 0) {
      e.preventDefault()
      tabBtnRefs.current[j]?.focus()
    }
  }

  return (
    <motion.div
      className="home clean-home settings-page"
      initial={reduced ? false : { opacity: 1, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
    >
      <section className="apps-section">
        <div className="settings-layout">
          <aside className={railCollapsed ? 'app-rail is-collapsed' : 'app-rail'} aria-label="Settings sections">
            <div className="app-rail-head">
              <div className="app-rail-title">settings</div>
            </div>
            <nav className="app-rail-nav" role="tablist" aria-label="Settings sections">
              <ButtonBase
                ref={(el) => { tabBtnRefs.current[0] = el }}
                type="button"
                role="tab"
                id="settings-tab-appearance"
                aria-selected={section === 'appearance'}
                aria-controls="settings-panel-appearance"
                tabIndex={section === 'appearance' ? 0 : -1}
                className={section === 'appearance' ? 'app-tab is-active' : 'app-tab'}
                onClick={() => setSection('appearance')}
                onKeyDown={(e) => onTabKeyDown(e, 0)}
                sx={{ justifyContent: 'flex-start', borderRadius: '12px' }}
              >
                <Sun size={18} aria-hidden="true" />
                <span className="app-tab-label">appearance</span>
              </ButtonBase>
              <ButtonBase
                ref={(el) => { tabBtnRefs.current[1] = el }}
                type="button"
                role="tab"
                id="settings-tab-model"
                aria-selected={section === 'model'}
                aria-controls="settings-panel-model"
                tabIndex={section === 'model' ? 0 : -1}
                className={section === 'model' ? 'app-tab is-active' : 'app-tab'}
                onClick={() => setSection('model')}
                onKeyDown={(e) => onTabKeyDown(e, 1)}
                sx={{ justifyContent: 'flex-start', borderRadius: '12px' }}
              >
                <Cpu size={18} aria-hidden="true" />
                <span className="app-tab-label">model</span>
                {selectedModelId && <Check size={15} style={{ marginLeft: 'auto' }} aria-hidden="true" />}
              </ButtonBase>
              <ButtonBase
                ref={(el) => { tabBtnRefs.current[2] = el }}
                type="button"
                role="tab"
                id="settings-tab-storage"
                aria-selected={section === 'storage'}
                aria-controls="settings-panel-storage"
                tabIndex={section === 'storage' ? 0 : -1}
                className={section === 'storage' ? 'app-tab is-active' : 'app-tab'}
                onClick={() => setSection('storage')}
                onKeyDown={(e) => onTabKeyDown(e, 2)}
                sx={{ justifyContent: 'flex-start', borderRadius: '12px' }}
              >
                <Database size={18} aria-hidden="true" />
                <span className="app-tab-label">storage</span>
              </ButtonBase>
            </nav>
            <div className="app-rail-foot">
              <ButtonBase
                type="button"
                className="app-tab app-rail-collapse"
                onClick={toggleRailCollapsed}
                aria-expanded={!railCollapsed}
                aria-label={railCollapsed ? 'Expand settings navigation' : 'Collapse settings navigation'}
                title={railCollapsed ? 'Expand settings navigation' : 'Collapse settings navigation'}
                sx={{ justifyContent: 'flex-start', borderRadius: '12px' }}
              >
                {railCollapsed ? <PanelLeftOpen size={18} aria-hidden="true" /> : <PanelLeftClose size={18} aria-hidden="true" />}
                <span className="app-tab-label">collapse</span>
              </ButtonBase>
            </div>
          </aside>
          <div className="settings-content">
            {section === 'appearance' && (
              <div className="tab-panel" id="settings-panel-appearance" role="tabpanel" aria-labelledby="settings-tab-appearance">
        <div className="g-panel settings-panel">
          <div className="bo-pagehead">
            <div>
              <h2>appearance</h2>
              <p>just for this device — applies to the hub and every app.</p>
            </div>
          </div>
          <div className="theme-options" role="radiogroup" aria-label="Theme">
            {THEME_OPTIONS.map((opt) => {
              const selected = preference === opt.id
              return (
                <ButtonBase
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  className={selected ? 'theme-option is-selected' : 'theme-option'}
                  onClick={() => setPreference(opt.id)}
                  sx={{
                    justifyContent: 'flex-start', textAlign: 'left', borderRadius: '14px',
                  }}
                >
                  <span className={`theme-swatch ${opt.swatch}`} aria-hidden="true" />
                  <span className="theme-option-text">
                    <strong>{opt.label}</strong>
                    <span>{opt.desc}</span>
                  </span>
                  {selected && <Check size={17} className="theme-check" aria-hidden="true" />}
                </ButtonBase>
              )
            })}
          </div>
          <p className="g-label" id="settings-nav-label" style={{ marginTop: 24 }}>navigation bar</p>
          <div className="theme-options" role="radiogroup" aria-labelledby="settings-nav-label">
            {NAV_OPTIONS.map((opt) => {
              const selected = navPosition === opt.id
              const Icon = opt.icon
              return (
                <ButtonBase
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  className={selected ? 'theme-option is-selected' : 'theme-option'}
                  onClick={() => onNavPositionChange(opt.id)}
                  sx={{
                    justifyContent: 'flex-start', textAlign: 'left', borderRadius: '14px',
                  }}
                >
                  <span className="nav-opt-icon" aria-hidden="true"><Icon size={19} /></span>
                  <span className="theme-option-text">
                    <strong>{opt.label}</strong>
                    <span>{opt.desc}</span>
                  </span>
                  {selected && <Check size={17} className="theme-check" aria-hidden="true" />}
                </ButtonBase>
              )
            })}
          </div>
          <p className="muted tiny settings-note">
            {preference === 'system'
              ? `following your device — now showing ${resolved}. saved on this device.`
              : 'saved on this device.'}
          </p>
        </div>
              </div>
            )}
            {section === 'model' && (
              <div className="tab-panel" id="settings-panel-model" role="tabpanel" aria-labelledby="settings-tab-model">
        <div className="g-panel settings-panel">
          <div className="bo-pagehead">
            <div>
              <h2>model</h2>
              <p>your apps think with the model you pick. test one once — only a passing test selects it.</p>
            </div>
          </div>
          <div className="model-list">
            {models.map((m) => {
              const Icon = MODEL_ICONS[m.id] ?? Cpu
              const isSelected = selectedModelId === m.id
              const isTesting = testingId === m.id
              const result = results[m.id]
              return (
                <div key={m.id} className={isSelected ? 'model-card is-selected' : 'model-card'}>
                  <span className="app-icon model-icon" aria-hidden="true"><Icon size={19} /></span>
                  <div className="flex-1 model-card-body">
                    <div className="model-card-top">
                      <strong>{m.title}</strong>
                    </div>
                    <p className="model-desc">{m.desc}</p>
                    {result && (
                      <p className={result.ok ? 'model-result ok' : 'model-result fail'} role="status">
                        {result.ok ? <Check size={14} aria-hidden="true" /> : <X size={14} aria-hidden="true" />}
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
                    disabled={testingId !== null}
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
            <div className="model-ready">
              <p className="small">
                <strong>{selectedTitle}</strong> is your model — your apps are ready.
              </p>
              <Button variant="contained" onClick={onOpenApps} endIcon={<ArrowRight size={15} aria-hidden="true" />}>
                go to your apps
              </Button>
            </div>
          )}
        </div>
              </div>
            )}
            {section === 'storage' && (
              <div className="tab-panel" id="settings-panel-storage" role="tabpanel" aria-labelledby="settings-tab-storage">
        <div className="g-panel settings-panel">
          <div className="bo-pagehead">
            <div>
              <h2>storage</h2>
              <p>everything you save lives on this device, in this browser.</p>
            </div>
          </div>
          {(() => {
            const { totalBytes, percent } = summarizeStorageUsage(storageEntries)
            return (
              <>
                <div className="bar-row" role="img" aria-label={`your saved items use about ${formatStorageBytes(totalBytes)}, ${percent} percent of the roughly 5 MB this browser allows`}>
                  <span className="bar-label" aria-hidden="true">your saved items</span>
                  <span className="bar-track" aria-hidden="true"><span className="bar-fill" style={{ width: `${percent}%` }} /></span>
                  <span className="bar-pct muted tiny" aria-hidden="true">{percent}%</span>
                </div>
                <div className="stats-bars" style={{ marginTop: 8 }}>
                  {storageEntries.map((e) => {
                    const pct = totalBytes > 0 ? Math.max(1, Math.round((e.bytes / totalBytes) * 100)) : 0
                    return (
                      <div key={e.id} className="bar-row" role="img" aria-label={`${e.label}: about ${formatStorageBytes(e.bytes)}`}>
                        <span className="bar-label" aria-hidden="true">{e.label}</span>
                        <span className="bar-track" aria-hidden="true"><span className="bar-fill" style={{ width: `${pct}%` }} /></span>
                        <span className="bar-pct muted tiny" aria-hidden="true">{formatStorageBytes(e.bytes)}</span>
                      </div>
                    )
                  })}
                </div>
                <p className="muted tiny settings-note">
                  {percent >= 80
                    ? 'getting full — export or delete older items soon so saving keeps working.'
                    : 'sizes are approximate. if saving ever says storage is full, export older items there first.'}
                </p>
              </>
            )
          })()}
        </div>
              </div>
            )}
          </div>
        </div>
      </section>
    </motion.div>
  )
}
