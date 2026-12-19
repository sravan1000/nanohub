// Home carries no app index — Explore (`#/apps`) is the single app
// directory, so home stays hero + CTAs only. Renders the real shell over
// happy-dom storage. View swaps are driven through the public buttons
// (hash contract) and by deep-linking each route (first paint), since
// framer-motion's exit loop does not tick under happy-dom.
// @ts-ignore — bun:test types not in registry, runtime provides it
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { GlobalRegistrator } from '@happy-dom/global-registrator'

const { createRoot } = await import('react-dom/client')
const { act, createElement } = await import('react')
const App = (await import('../App')).default

;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true

beforeAll(() => {
  GlobalRegistrator.register()
  if (typeof window.matchMedia !== 'function') {
    window.matchMedia = ((query: string) => ({
      matches: false,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
      onchange: null,
    })) as any
  }
})

afterAll(() => {
  GlobalRegistrator.unregister()
})

beforeEach(() => {
  window.localStorage.clear()
  // happy-dom boots on about:blank where pushState('/#/...') silently
  // no-ops, so routes are set through location.hash instead.
  location.hash = ''
})

async function flush(ms = 80) {
  await act(async () => {
    await new Promise((r) => setTimeout(r, ms))
  })
}

async function renderAppAt(hash: string) {
  location.hash = hash
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () => {
    root.render(createElement(App))
  })
  await flush()
  return { container, root }
}

async function cleanup(root: ReturnType<typeof createRoot>, container: HTMLElement) {
  await act(async () => {
    root.unmount()
  })
  container.remove()
}

const byText = (c: HTMLElement, text: string) =>
  [...c.querySelectorAll('button')].find((b) => (b.textContent || '').trim().toLowerCase().includes(text.toLowerCase()))

// Visible text only — textContent would drag in MUI's injected <style> CSS.
function visibleText(el: Element): string {
  if (el.nodeName === 'STYLE' || el.nodeName === 'SCRIPT') return ''
  return [...el.childNodes].map((n) => (n.nodeType === 3 ? n.textContent || '' : visibleText(n as Element))).join(' ')
}

describe('Home — hero only, no app index', () => {
  test('home shows hero CTAs and no app rows; explore lists every app', async () => {
    const home = await renderAppAt('')
    try {
      const text = visibleText(home.container)
      expect(text.toLowerCase()).toContain('quietly grows')
      expect(byText(home.container, 'explore apps')).toBeTruthy()
      expect(byText(home.container, 'open notebook')).toBeTruthy()
      // The duplicated directory is gone: no numbered rows, no app titles.
      expect(home.container.querySelectorAll('.app-row').length).toBe(0)
      expect(text).not.toContain('Nano NoteBook')
      expect(text).not.toContain('Nano Export')
      expect(text).not.toContain('Your apps preview')
    } finally {
      await cleanup(home.root, home.container)
    }

    const explore = await renderAppAt('#/apps')
    try {
      expect(explore.container.querySelectorAll('.app-row').length).toBeGreaterThanOrEqual(4)
      expect(visibleText(explore.container)).toContain('Nano NoteBook')
      expect(visibleText(explore.container)).toContain('Nano Export')
    } finally {
      await cleanup(explore.root, explore.container)
    }
  })

  test('open notebook shortcut navigates to #/notebook (model gate with no model)', async () => {
    const home = await renderAppAt('')
    try {
      await act(async () => {
        byText(home.container, 'open notebook')?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
      })
      await flush()
      expect(location.hash).toBe('#/notebook')
    } finally {
      await cleanup(home.root, home.container)
    }

    const notebook = await renderAppAt('#/notebook')
    try {
      // No model selected yet: the gate stands in for the app shell.
      expect(visibleText(notebook.container).toLowerCase()).toContain('first, choose your model')
    } finally {
      await cleanup(notebook.root, notebook.container)
    }
  })
})
