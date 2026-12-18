// CRIT-001 — a render throw must show the recovery panel, keep the shell
// alive, and let the user get back to hub without a white screen.
// Registers happy-dom lazily (beforeAll/afterAll) like useJournal.test.ts so
// full-suite runs don't clash over the global document; renders via
// react-dom directly instead of @testing-library/react (its cached document
// binding breaks when another file unregisters happy-dom first).
// @ts-ignore — bun:test types not in registry, runtime provides it
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { GlobalRegistrator } from '@happy-dom/global-registrator'

const { createRoot } = await import('react-dom/client')
const { act, createElement } = await import('react')
const { ErrorBoundary } = await import('../ErrorBoundary')

;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true

beforeAll(() => {
  GlobalRegistrator.register()
})

afterAll(() => {
  GlobalRegistrator.unregister()
})

async function renderBoundary(element: React.ReactNode) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () => {
    root.render(element)
  })
  return { container, root }
}

function Boom(): never {
  throw new Error('render exploded')
}

describe('ErrorBoundary — CRIT-001', () => {
  test('throwing child shows the recovery panel instead of crashing', async () => {
    const errSpy = console.error
    console.error = () => {}
    try {
      const { container } = await renderBoundary(
        createElement(ErrorBoundary, { onBackToHub: () => {}, children: createElement(Boom) }),
      )
      expect(container.textContent).toMatch(/something broke/i)
      expect(container.textContent).toMatch(/still saved on this device/i)
      const buttons = [...container.querySelectorAll('button')].map((b) => b.textContent || '')
      expect(buttons.some((t) => /back to hub/i.test(t))).toBe(true)
      expect(buttons.some((t) => /reload/i.test(t))).toBe(true)
    } finally {
      console.error = errSpy
    }
  })

  test('healthy children render untouched', async () => {
    const { container } = await renderBoundary(
      createElement(ErrorBoundary, { onBackToHub: () => {}, children: createElement('p', null, 'all fine here') }),
    )
    expect(container.textContent).toContain('all fine here')
    expect(container.textContent).not.toMatch(/something broke/i)
  })

  test('back-to-hub resets the boundary so children render again', async () => {
    const errSpy = console.error
    console.error = () => {}
    let shouldThrow = true
    function MaybeBoom() {
      if (shouldThrow) throw new Error('render exploded')
      return createElement('p', null, 'recovered content')
    }
    try {
      const { container } = await renderBoundary(
        createElement(ErrorBoundary, { onBackToHub: () => { shouldThrow = false }, children: createElement(MaybeBoom) }),
      )
      expect(container.textContent).toMatch(/something broke/i)
      shouldThrow = false
      const btn = [...container.querySelectorAll('button')].find((b) => /back to hub/i.test(b.textContent || ''))
      await act(async () => {
        btn?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
      })
      expect(container.textContent).toContain('recovered content')
    } finally {
      console.error = errSpy
    }
  })
})
