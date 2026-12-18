// CRIT-005 (+CRIT-009 class) — settings page contract: sections switch,
// appearance answers (theme/nav) apply + persist, model section lists the
// catalog with the selected model marked. Renders the real page inside the
// real providers over happy-dom storage (lazy registration, react-dom).
// @ts-ignore — bun:test types not in registry, runtime provides it
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { GlobalRegistrator } from '@happy-dom/global-registrator'

const { createRoot } = await import('react-dom/client')
const { act, createElement } = await import('react')
const SettingsPage = (await import('../SettingsPage')).default
const { ThemeProvider } = await import('../components/ThemeProvider')
const { ToastProvider } = await import('../components/Toast')

;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true

beforeAll(() => {
  GlobalRegistrator.register()
})

afterAll(() => {
  GlobalRegistrator.unregister()
})

beforeEach(() => {
  window.localStorage.clear()
  delete document.documentElement.dataset.theme
})

async function renderSettings(onNavPositionChange: (p: string) => void) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () => {
    root.render(createElement(ThemeProvider, null,
      createElement(ToastProvider, null,
        createElement(SettingsPage, {
          onOpenApps: () => {},
          onModelSelected: () => {},
          navPosition: 'left',
          onNavPositionChange,
        }),
      ),
    ))
  })
  return { container, root }
}

async function click(el: Element | undefined) {
  await act(async () => {
    el?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  })
}

const byText = (c: HTMLElement, text: string) =>
  [...c.querySelectorAll('button')].find((b) => (b.textContent || '').trim().startsWith(text))

describe('SettingsPage contract — CRIT-005', () => {
  test('with a model selected it lands on appearance; model tab switches sections', async () => {
    window.localStorage.setItem('nano-hub:model:v1', 'offline-basics')
    const { container, root } = await renderSettings(() => {})
    expect(container.textContent).toMatch(/navigation bar/i)
    expect(container.textContent).not.toMatch(/simple built-in matching/i)
    await click(byText(container, 'model'))
    expect(container.textContent).toMatch(/offline basics/i)
    expect(container.textContent).toMatch(/Selected/i)
    await act(async () => { root.unmount() })
  })

  test('with no model selected it lands on the model section', async () => {
    const { container, root } = await renderSettings(() => {})
    expect(container.textContent).toMatch(/test one once/i)
    await act(async () => { root.unmount() })
  })

  test('qwen is listed but never preselected; no model is marked selected', async () => {
    const { container, root } = await renderSettings(() => {})
    // No stored selection → lands on model section, qwen tile visible,
    // and nothing carries the Selected marker until a test passes.
    expect(container.textContent).toMatch(/qwen/i)
    expect(container.textContent).toMatch(/downloads once/i)
    expect(container.textContent).not.toMatch(/Selected/)
    expect(window.localStorage.getItem('nano-hub:model:v1')).toBeNull()
    await act(async () => { root.unmount() })
  })

  test('clicking the already-selected model does not re-test it', async () => {
    window.localStorage.setItem('nano-hub:model:v1', 'qwen2.5-1.5b')
    const { container, root } = await renderSettings(() => {})
    await click(byText(container, 'model'))
    const btn = [...container.querySelectorAll('button')].find(
      (b) => b.getAttribute('aria-label') === 'qwen selected',
    ) as HTMLButtonElement | undefined
    expect(btn).toBeTruthy()
    expect(btn!.disabled).toBe(true)
    await click(btn)
    // No re-probe: no download progress, no failure line under the
    // still-selected tile, selection untouched.
    expect(container.textContent).not.toMatch(/downloading qwen/i)
    expect(container.textContent).not.toMatch(/could not download or start/i)
    expect(window.localStorage.getItem('nano-hub:model:v1')).toBe('qwen2.5-1.5b')
    await act(async () => { root.unmount() })
  })

  test('theme radio applies immediately and persists', async () => {
    window.localStorage.setItem('nano-hub:model:v1', 'offline-basics')
    const { container, root } = await renderSettings(() => {})
    const dark = [...container.querySelectorAll('[role="radio"]')].find((r) => /dark/i.test(r.textContent || ''))
    await click(dark)
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(window.localStorage.getItem('nano-hub:theme:v1')).toBe('dark')
    expect(dark?.getAttribute('aria-checked')).toBe('true')
    await act(async () => { root.unmount() })
  })

  test('nav position radio reports the choice upward', async () => {
    window.localStorage.setItem('nano-hub:model:v1', 'offline-basics')
    const seen: string[] = []
    const { container, root } = await renderSettings((p) => seen.push(p))
    const right = [...container.querySelectorAll('[role="radio"]')].find((r) => /right sidebar/i.test(r.textContent || ''))
    await click(right)
    expect(seen).toEqual(['right'])
    await act(async () => { root.unmount() })
  })
})
