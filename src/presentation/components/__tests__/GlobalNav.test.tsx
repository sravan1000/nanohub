// @ts-ignore — bun:test types not in registry, runtime provides it
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { GlobalRegistrator } from '@happy-dom/global-registrator'

const { createRoot } = await import('react-dom/client')
const { act, createElement } = await import('react')
const GlobalNav = (await import('../GlobalNav')).default
const { ThemeProvider } = await import('../ThemeProvider')

;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true

beforeAll(() => {
  GlobalRegistrator.register()
})

afterAll(() => {
  GlobalRegistrator.unregister()
})

async function renderNav(overrides: Partial<Parameters<typeof GlobalNav>[0]> = {}) {
  const events: string[] = []
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const props: Parameters<typeof GlobalNav>[0] = {
    view: 'home',
    navPosition: 'left',
    navCollapsed: false,
    onToggleCollapse: () => events.push('collapse'),
    onHome: () => events.push('home'),
    onExplore: () => events.push('apps'),
    onOpenApp: (id) => events.push(id),
    onReports: () => events.push('reports'),
    onSettings: () => events.push('settings'),
    canInstall: false,
    onInstall: () => events.push('install'),
    ...overrides,
  }
  await act(async () => {
    root.render(createElement(ThemeProvider, null, createElement(GlobalNav, props)))
  })
  return {
    container,
    root,
    events,
    async cleanup() {
      await act(async () => { root.unmount() })
      container.remove()
    },
  }
}

async function click(el: Element | null | undefined) {
  await act(async () => {
    el?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  })
}

describe('GlobalNav — respects sidebar choice on mobile and exposes every page', () => {
  test('left sidebar mode renders left aside + left drawer FAB and NO bottom bar', async () => {
    const view = await renderNav({ navPosition: 'left' })
    try {
      expect(view.container.querySelector('.hub-side')).toBeTruthy()
      expect(view.container.querySelector('.hub-side.is-right')).toBeNull()
      expect(view.container.querySelector('.hub-drawer-fab.is-left')).toBeTruthy()
      expect(view.container.querySelector('.hub-bottom')).toBeNull()
    } finally {
      await view.cleanup()
    }
  })

  test('right sidebar mode renders right aside + right drawer FAB and NO bottom bar', async () => {
    const view = await renderNav({ navPosition: 'right' })
    try {
      expect(view.container.querySelector('.hub-side.is-right')).toBeTruthy()
      expect(view.container.querySelector('.hub-drawer-fab.is-right')).toBeTruthy()
      expect(view.container.querySelector('.hub-bottom')).toBeNull()
    } finally {
      await view.cleanup()
    }
  })

  test('opening the side drawer exposes all 8 pages + install action and navigates cleanly', async () => {
    const view = await renderNav({ navPosition: 'left', canInstall: true })
    try {
      const fab = view.container.querySelector('.hub-drawer-fab.is-left')
      await click(fab)
      const drawer = document.body.querySelector('#hub-nav-drawer')
      expect(drawer).toBeTruthy()
      const labels = [...drawer!.querySelectorAll('.hub-drawer-item-label')].map((el) => el.textContent?.trim())
      expect(labels).toEqual(['home', 'apps', 'notebook', 'chat', 'summary', 'export', 'reports', 'settings', 'install app'])
      const exportBtn = [...drawer!.querySelectorAll('.hub-drawer-item')].find((b) => b.textContent?.trim() === 'export')
      await click(exportBtn)
      expect(view.events).toEqual(['export'])
    } finally {
      await view.cleanup()
    }
  })

  test('bottom bar mode renders 5 mobile slots (4 core + more) and highlights more on secondary routes', async () => {
    const view = await renderNav({ navPosition: 'bottom', view: 'export' })
    try {
      expect(view.container.querySelector('.hub-side')).toBeNull()
      expect(view.container.querySelector('.hub-drawer-fab')).toBeNull()
      const mobileButtons = [...view.container.querySelectorAll('.hub-bottom-mobile .hub-bottom-btn')]
      expect(mobileButtons.map((b) => b.textContent?.trim())).toEqual(['home', 'notebook', 'chat', 'summary', 'more'])
      const moreBtn = mobileButtons[4]
      expect(moreBtn?.className).toContain('is-active')
      await click(moreBtn)
      const drawer = document.body.querySelector('.hub-drawer-paper.anchor-bottom')
      expect(drawer).toBeTruthy()
      const labels = [...drawer!.querySelectorAll('.hub-drawer-item-label')].map((el) => el.textContent?.trim())
      expect(labels).toEqual(['home', 'apps', 'notebook', 'chat', 'summary', 'export', 'reports', 'settings'])
    } finally {
      await view.cleanup()
    }
  })

  test('sidebar includes install button only when canInstall is true', async () => {
    const withoutInstall = await renderNav({ navPosition: 'left', canInstall: false })
    try {
      expect(withoutInstall.container.querySelector('.hub-side .hub-install-btn')).toBeNull()
    } finally {
      await withoutInstall.cleanup()
    }

    const withInstall = await renderNav({ navPosition: 'left', canInstall: true })
    try {
      const btn = withInstall.container.querySelector('.hub-side .hub-install-btn')
      expect(btn).toBeTruthy()
      await click(btn)
      expect(withInstall.events).toEqual(['install'])
    } finally {
      await withInstall.cleanup()
    }
  })
})
