// NoteBook create flow: a successful Create note lands on the notes list
// (the saved note visible there) instead of stranding the user on the
// emptied form; a duplicate save stays on the form with its warning.
// Renders the real app inside the real providers over happy-dom storage;
// Nano is absent here, so insights settle through their fallbacks. The
// note text arrives via the draft-restore path (content initialises from
// the saved draft), which is how a half-written note reopens anyway.
// @ts-ignore — bun:test types not in registry, runtime provides it
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { GlobalRegistrator } from '@happy-dom/global-registrator'

const { createRoot } = await import('react-dom/client')
const { act, createElement } = await import('react')
const NoteBook = (await import('../apps/NoteBook')).default
const { ThemeProvider } = await import('../components/ThemeProvider')
const { ToastProvider } = await import('../components/Toast')

;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true

const DRAFT_KEY = 'nano-hub:journal:draft:v1'
const NOTE = 'We need to ship the onboarding checklist tomorrow.'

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

async function renderNoteBook() {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () => {
    root.render(createElement(ThemeProvider, null,
      createElement(ToastProvider, null,
        createElement(NoteBook, { onOpenApp: () => {} }),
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

const byAriaLabel = (c: HTMLElement, label: string) =>
  [...c.querySelectorAll('button')].find((b) => b.getAttribute('aria-label') === label)

describe('NoteBook create flow', () => {
  test('successful Create note lands on the notes list with the new note visible', async () => {
    window.localStorage.setItem(DRAFT_KEY, NOTE)
    const { container, root } = await renderNoteBook()
    expect(container.querySelector('#notebook-panel-add')).toBeTruthy()
    await click(byText(container, 'Create note'))
    await act(async () => {})
    await act(async () => {})

    // Landed on the list: add surface gone, saved-notes list showing the note.
    expect(container.querySelector('#notebook-panel-add')).toBeNull()
    expect(container.textContent).toMatch(/saved notes \(1\)/)
    expect(container.textContent).toContain('onboarding checklist')
    expect(container.textContent).toMatch(/created/)
    await act(async () => { root.unmount() })
  })

  test('duplicate save stays on the form with its warning', async () => {
    window.localStorage.setItem(DRAFT_KEY, NOTE)
    const first = await renderNoteBook()
    await click(byText(first.container, 'Create note'))
    await act(async () => {})
    expect(first.container.querySelector('#notebook-panel-add')).toBeNull()
    await act(async () => { first.root.unmount() })

    // Same text again (draft-restored), via the rail New note button.
    window.localStorage.setItem(DRAFT_KEY, NOTE)
    const second = await renderNoteBook()
    await click(byAriaLabel(second.container, 'Create a new note'))
    await act(async () => {})
    expect(second.container.querySelector('#notebook-panel-add')).toBeTruthy()

    await click(byText(second.container, 'Create note'))
    await act(async () => {})
    expect(second.container.querySelector('#notebook-panel-add')).toBeTruthy()
    expect(second.container.textContent).toMatch(/already saved as/)
    await act(async () => { second.root.unmount() })
  })
})
