import { useEffect, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Button, ButtonBase, Chip, Paper } from '@mui/material'
import { ArrowRight, Check, Cpu, Feather, Sparkles, type LucideIcon } from 'lucide-react'
import { getContainer } from '../application/container'
import { useTheme } from './components/ThemeProvider'
import { useToast } from './components/Toast'
import { modelTitle, type ModelAvailability } from '../domain/entities/Models'
import type { ThemePreference as AppearancePreference } from '../domain/ports/IThemePreferences'

interface Props {
  onBack: () => void
  onOpenApps: () => void
  onModelSelected: (id: string) => void
}

const THEME_OPTIONS: Array<{ id: AppearancePreference; label: string; desc: string; swatch: string }> = [
  { id: 'light', label: 'light', desc: 'bright & calm', swatch: 'theme-swatch-light' },
  { id: 'dark', label: 'dark', desc: 'easy at night', swatch: 'theme-swatch-dark' },
  { id: 'system', label: 'system', desc: 'follows your device', swatch: 'theme-swatch-system' },
]

const MODEL_ICONS: Record<string, LucideIcon> = {
  'gemini-nano': Sparkles,
  'offline-basics': Feather,
}

function availabilityText(a: ModelAvailability | undefined): string {
  if (!a) return 'checking…'
  if (a === 'available') return 'available here'
  if (a === 'downloadable') return 'still downloading'
  return 'not in this browser'
}

function loadSelectedModel(): string | null {
  try {
    return getContainer().modelService.getSelectedModelId()
  } catch {
    return null
  }
}

export default function SettingsPage({ onBack, onOpenApps, onModelSelected }: Props) {
  const reduced = useReducedMotion()
  const { preference, resolved, setPreference } = useTheme()
  const { notify } = useToast()
  const [selectedModelId, setSelectedModelId] = useState<string | null>(loadSelectedModel)
  const [availability, setAvailability] = useState<Record<string, ModelAvailability>>({})
  const [testingId, setTestingId] = useState<string | null>(null)
  const [results, setResults] = useState<Record<string, { ok: boolean; detail: string }>>({})

  const models = (() => {
    try {
      return getContainer().modelService.listModels()
    } catch {
      return []
    }
  })()

  useEffect(() => {
    let live = true
    void (async () => {
      try {
        const svc = getContainer().modelService
        const entries = await Promise.all(
          svc.listModels().map(async (m) => [m.id, await svc.availability(m.id)] as const),
        )
        if (live) setAvailability(Object.fromEntries(entries))
      } catch {
        // chips just stay at "checking…" — a test tap still gives the real answer
      }
    })()
    return () => { live = false }
  }, [])

  const handleTest = async (id: string) => {
    if (testingId) return
    setTestingId(id)
    try {
      const svc = getContainer().modelService
      const res = await svc.testAndSelect(id)
      setResults((prev) => ({ ...prev, [id]: { ok: res.ok, detail: res.detail } }))
      if (res.selectedModelId) {
        setSelectedModelId(res.selectedModelId)
        onModelSelected(res.selectedModelId)
      }
      if (res.ok) {
        notify('created', res.selectedModelId === id ? `${modelTitle(id)} is ready — your apps will use it.` : res.detail)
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
                    border: '1px solid', borderColor: selected ? 'primary.main' : 'divider',
                    bgcolor: selected ? 'action.selected' : 'transparent',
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
          <p className="muted tiny settings-note">
            {preference === 'system'
              ? `following your device — now showing ${resolved}.`
              : 'applies to the hub and every app.'}{' '}
            saved on this device.
          </p>
        </Paper>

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
                <Paper key={m.id} variant="outlined" elevation={0} className={isSelected ? 'model-card is-selected' : 'model-card'} sx={{ borderRadius: '20px', bgcolor: 'background.paper' }}>
                  <span className="app-icon model-icon" aria-hidden="true"><Icon size={19} /></span>
                  <div className="flex-1 model-card-body">
                    <div className="model-card-top">
                      <strong>{m.title}</strong>
                      <Chip
                        size="small"
                        className="model-chip"
                        color={isSelected ? 'primary' : 'default'}
                        variant={isSelected ? 'filled' : 'outlined'}
                        label={isSelected ? 'in use' : availabilityText(availability[m.id])}
                      />
                    </div>
                    <p className="model-desc">{m.desc}</p>
                    {result && (
                      <p className={result.ok ? 'model-result ok' : 'model-result fail'} role="status">
                        {result.detail}
                      </p>
                    )}
                  </div>
                  <Button
                    type="button"
                    variant="outlined"
                    className="model-test-btn"
                    onClick={() => void handleTest(m.id)}
                    disabled={testingId !== null}
                    aria-label={isSelected ? `Test ${m.title} again` : `Test and use ${m.title}`}
                  >
                    {isTesting ? 'testing…' : isSelected ? 'test again' : 'test & use'}
                  </Button>
                </Paper>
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
      </section>
    </motion.div>
  )
}
