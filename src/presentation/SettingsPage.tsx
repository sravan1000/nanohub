import { useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Button, ButtonBase, CircularProgress, Paper } from '@mui/material'
import { ArrowRight, Check, Cpu, Feather, PanelBottom, PanelLeft, PanelRight, Sparkles, Sun, X, type LucideIcon } from 'lucide-react'
import { getContainer } from '../application/container'
import { useTheme } from './components/ThemeProvider'
import { useToast } from './components/Toast'
import { modelTitle } from '../domain/entities/Models'
import type { ThemePreference as AppearancePreference } from '../domain/ports/IThemePreferences'
import type { NavPosition } from '../domain/ports/INavPreferences'

interface Props {
  onBack: () => void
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

function loadSelectedModel(): string | null {
  try {
    return getContainer().modelService.getSelectedModelId()
  } catch {
    return null
  }
}

export default function SettingsPage({ onBack, onOpenApps, onModelSelected, navPosition, onNavPositionChange }: Props) {
  const reduced = useReducedMotion()
  const { preference, resolved, setPreference } = useTheme()
  const { notify } = useToast()
  const [selectedModelId, setSelectedModelId] = useState<string | null>(loadSelectedModel)
  const [testingId, setTestingId] = useState<string | null>(null)
  const [results, setResults] = useState<Record<string, { ok: boolean; detail: string }>>({})
  // Left-nav sections: appearance / model. First-time visitors (no model
  // picked yet) land on model — that is why they came.
  const [section, setSection] = useState<'appearance' | 'model'>(() => (loadSelectedModel() ? 'appearance' : 'model'))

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

  return (
    <motion.div
      className="home clean-home settings-page"
      initial={reduced ? false : { opacity: 1, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
    >
      <section className="apps-section">
        <div className="section-head section-head-row">
          <h2>settings</h2>
          <Button variant="outlined" onClick={onBack}>← back</Button>
        </div>
        <p className="muted small settings-intro">just for this device.</p>

        <div className="settings-layout">
          <Paper variant="outlined" elevation={0} className="app-tabs settings-nav" role="tablist" aria-label="Settings sections" sx={{ borderRadius: '20px', bgcolor: 'background.paper' }}>
            <ButtonBase
              type="button"
              role="tab"
              id="settings-tab-appearance"
              aria-selected={section === 'appearance'}
              aria-controls="settings-panel-appearance"
              className={section === 'appearance' ? 'app-tab is-active' : 'app-tab'}
              onClick={() => setSection('appearance')}
              sx={{ justifyContent: 'flex-start', borderRadius: '12px' }}
            >
              <Sun size={18} aria-hidden="true" />
              <span className="app-tab-label">appearance</span>
            </ButtonBase>
            <ButtonBase
              type="button"
              role="tab"
              id="settings-tab-model"
              aria-selected={section === 'model'}
              aria-controls="settings-panel-model"
              className={section === 'model' ? 'app-tab is-active' : 'app-tab'}
              onClick={() => setSection('model')}
              sx={{ justifyContent: 'flex-start', borderRadius: '12px' }}
            >
              <Cpu size={18} aria-hidden="true" />
              <span className="app-tab-label">model</span>
              {selectedModelId && <Check size={15} style={{ marginLeft: 'auto' }} aria-hidden="true" />}
            </ButtonBase>
          </Paper>
          <div className="settings-content">
            {section === 'appearance' && (
              <div className="tab-panel" id="settings-panel-appearance" role="tabpanel" aria-labelledby="settings-tab-appearance">
        <Paper variant="outlined" elevation={0} className="settings-panel" sx={{ borderRadius: '20px', p: { xs: 2, sm: 2.75 }, bgcolor: 'background.paper' }}>
          <p className="settings-label" id="settings-appearance-label">appearance</p>
          <div className="theme-options" role="radiogroup" aria-labelledby="settings-appearance-label">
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
          <p className="settings-label" id="settings-nav-label" style={{ marginTop: 24 }}>navigation bar</p>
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
              ? `following your device — now showing ${resolved}.`
              : 'applies to the hub and every app.'}{' '}
            saved on this device.
          </p>
        </Paper>
              </div>
            )}
            {section === 'model' && (
              <div className="tab-panel" id="settings-panel-model" role="tabpanel" aria-labelledby="settings-tab-model">
        <Paper variant="outlined" elevation={0} className="settings-panel" sx={{ borderRadius: '20px', p: { xs: 2, sm: 2.75 }, bgcolor: 'background.paper' }}>
          <p className="settings-label" id="settings-model-label">model</p>
          <p className="muted small settings-model-note">
            your apps think with the model you pick. test one once — only a passing test selects it.
          </p>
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
        </Paper>
              </div>
            )}
          </div>
        </div>
      </section>
    </motion.div>
  )
}
