// CRIT-005 — pin the AppTabs rail contract (ids, aria pairing, roving
// focus, manual activation) so a visual refactor can't silently break tab
// semantics again (the CRIT-009 incident class). Renders via react-dom
// directly with lazy happy-dom registration (see ErrorBoundary.test).
// @ts-ignore — bun:test types not in registry, runtime provides it
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { GlobalRegistrator } from '@happy-dom/global-registrator'

const { createRoot } = await import('react-dom/client')
const { act, createElement } = await import('react')
const { House, StickyNote, ChartColumn } = await import('lucide-react')
const { default: AppTabs } = await import('../AppTabs')

;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true

beforeAll(() => {
  GlobalRegistrator.register()
})

afterAll(() => {
  GlobalRegistrator.unregister()
})

async function renderTabs(onChange: (id: string) => void) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () => {
    root.render(createElement(AppTabs, {
      ariaLabel: 'notebook sections',
      storageId: 'notebook',
      title: 'Nano NoteBook',
      createButton: createElement('button', { type: 'button' }, 'New note'),
      helpButton: createElement('button', { type: 'button' }, 'i'),
      value: 'home',
      onChange,
      tabs: [
        { id: 'home', label: 'home', icon: House },
        { id: 'notes', label: 'notes (2)', icon: StickyNote },
        { id: 'stats', label: 'stats', icon: ChartColumn },
      ],
      children: createElement('p', null, 'panel body'),
    }))
  })
  return { container, root }
}

const tabsOf = (c: HTMLElement) => [...c.querySelectorAll('[role="tab"]')] as HTMLElement[]

describe('AppTabs rail contract — CRIT-005', () => {
  test('tab ids pair with panel ids and selection is exposed', async () => {
    const { container, root } = await renderTabs(() => {})
    const tabs = tabsOf(container)
    expect(tabs.map((t) => t.id)).toEqual(['notebook-tab-home', 'notebook-tab-notes', 'notebook-tab-stats'])
    expect(tabs.map((t) => t.getAttribute('aria-controls'))).toEqual([
      'notebook-panel-home',
      'notebook-panel-notes',
      'notebook-panel-stats',
    ])
    expect(tabs.map((t) => t.getAttribute('aria-selected'))).toEqual(['true', 'false', 'false'])
    expect(tabs.map((t) => t.tabIndex)).toEqual([0, -1, -1])
    await act(async () => { root.unmount() })
  })

  test('clicking a tab calls onChange with its id', async () => {
    const seen: string[] = []
    const { container, root } = await renderTabs((id) => seen.push(id))
    await act(async () => {
      tabsOf(container)[1]!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    })
    expect(seen).toEqual(['notes'])
    await act(async () => { root.unmount() })
  })

  test('arrow keys move focus only (manual activation, no onChange)', async () => {
    const seen: string[] = []
    const { container, root } = await renderTabs((id) => seen.push(id))
    const tabs = tabsOf(container)
    tabs[0]!.focus()
    await act(async () => {
      tabs[0]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    })
    expect(document.activeElement).toBe(tabs[1])
    expect(seen).toEqual([])
    await act(async () => {
      tabs[1]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }))
    })
    expect(document.activeElement).toBe(tabs[0])
    expect(seen).toEqual([])
    await act(async () => { root.unmount() })
  })

  test('collapse toggle folds and unfolds the rail (CRIT-087)', async () => {
    const { container, root } = await renderTabs(() => {})
    const toggle = [...container.querySelectorAll('button')].find((b) => b.getAttribute('aria-label') === 'Collapse app navigation') as HTMLElement
    expect(toggle).toBeTruthy()
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    expect(container.querySelector('.app-rail')?.classList.contains('is-collapsed')).toBe(false)
    await act(async () => {
      toggle.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    })
    expect(container.querySelector('.app-rail')?.classList.contains('is-collapsed')).toBe(true)
    const expander = [...container.querySelectorAll('button')].find((b) => b.getAttribute('aria-label') === 'Expand app navigation') as HTMLElement
    expect(expander.getAttribute('aria-expanded')).toBe('false')
    await act(async () => {
      expander.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    })
    expect(container.querySelector('.app-rail')?.classList.contains('is-collapsed')).toBe(false)
    await act(async () => { root.unmount() })
  })

  test('rail carries title, create button, and help affordance — no back (CRIT-074)', async () => {
    const { container, root } = await renderTabs(() => {})
    expect(container.textContent).toContain('Nano NoteBook')
    expect(container.textContent).toContain('New note')
    const back = [...container.querySelectorAll('button')].find((b) => /back to nano hub/i.test(b.getAttribute('aria-label') || ''))
    expect(back).toBeFalsy()
    await act(async () => { root.unmount() })
  })

  test('value outside tabs renders plain nav buttons with no tablist/aria-selected (CRIT-096)', async () => {
    const container = document.createElement('div')
    document.body.appendChild(container)
    const root = createRoot(container)
    await act(async () => {
      root.render(createElement(AppTabs, {
        ariaLabel: 'notebook sections',
        storageId: 'notebook',
        title: 'Nano NoteBook',
        createButton: createElement('button', { type: 'button' }, 'New note'),
        helpButton: createElement('button', { type: 'button' }, 'i'),
        value: 'add',
        onChange: () => {},
        tabs: [{ id: 'notes', label: 'notes (1)', icon: StickyNote }],
        children: createElement('p', null, 'create panel'),
      }))
    })
    expect(container.querySelector('[role="tablist"]')).toBeNull()
    expect(container.querySelectorAll('[role="tab"]').length).toBe(0)
    const navBtn = document.getElementById('notebook-tab-notes') as HTMLElement
    expect(navBtn).toBeTruthy()
    expect(navBtn.getAttribute('aria-selected')).toBeNull()
    expect(navBtn.tabIndex).toBe(0)
    await act(async () => { root.unmount() })
  })
})
