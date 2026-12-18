// TEST-033 — the download anchor sequence is a regression pin (ENG-002):
// the synthetic anchor must be attached to the document when clicked or
// Firefox silently drops the download. Renders a minimal probe over the
// real useJournal + container over happy-dom storage; URL.createObjectURL
// and anchor click are stubbed to observe the sequence.
// @ts-ignore — bun:test types not in registry, runtime provides it
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { GlobalRegistrator } from '@happy-dom/global-registrator'

const { createRoot } = await import('react-dom/client')
const { act, createElement, useEffect } = await import('react')
const { useJournal } = await import('../../application/hooks/useJournal')

;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true

const JOURNAL_KEY = 'nano-hub:journal:v1'
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

beforeAll(() => {
  GlobalRegistrator.register()
})

afterAll(() => {
  GlobalRegistrator.unregister()
})

beforeEach(() => {
  window.localStorage.clear()
})

interface ObservedDownload {
  blob: Blob
  anchor: HTMLAnchorElement | null
  attachedAtClick: boolean
  downloadName: string
  revoked: string[]
  createCalls: number
}

// Captured lazily inside observeDownloads: module scope runs before
// GlobalRegistrator.register() in beforeAll, so `window` doesn't exist yet.
const realImpls: { create?: typeof URL.createObjectURL; revoke?: typeof URL.revokeObjectURL; click?: typeof window.HTMLAnchorElement.prototype.click } = {}

function observeDownloads(): ObservedDownload {
  realImpls.create = URL.createObjectURL
  realImpls.revoke = URL.revokeObjectURL
  realImpls.click = window.HTMLAnchorElement.prototype.click
  const seen: ObservedDownload = { blob: null as unknown as Blob, anchor: null, attachedAtClick: false, downloadName: '', revoked: [], createCalls: 0 }
  ;(URL as any).createObjectURL = (blob: Blob) => {
    seen.blob = blob
    seen.createCalls += 1
    return 'blob:mock-export'
  }
  ;(URL as any).revokeObjectURL = (url: string) => {
    seen.revoked.push(url)
  }
  window.HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) {
    seen.anchor = this
    seen.attachedAtClick = document.body.contains(this)
    seen.downloadName = this.download
  }
  return seen
}

function restoreDownloads() {
  if (realImpls.create) (URL as any).createObjectURL = realImpls.create
  if (realImpls.revoke) (URL as any).revokeObjectURL = realImpls.revoke
  if (realImpls.click) window.HTMLAnchorElement.prototype.click = realImpls.click
}

afterEach(() => {
  restoreDownloads()
})

async function renderExportProbe() {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  function Probe() {
    const j = useJournal()
    useEffect(() => {}, [])
    return createElement('div', null,
      createElement('button', { id: 'export-json', onClick: () => { void j.handleExport('json') } }, 'export json'),
      createElement('button', { id: 'export-md', onClick: () => { void j.handleExport('markdown') } }, 'export markdown'),
      // TEST-036 — the PERF-032 exporting flag, observable mid-build.
      createElement('span', { 'data-testid': 'exporting' }, j.exporting ? 'exporting' : 'idle'),
    )
  }
  await act(async () => {
    root.render(createElement(Probe))
  })
  return { container, root }
}

async function clickById(container: HTMLElement, id: string) {
  const el = container.querySelector(`#${id}`)
  await act(async () => {
    el?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  })
}

function seedEntries(titles: string[]) {
  const entries = titles.map((title, i) => ({
    id: `seed-${i}`,
    title,
    content: `body ${i}`,
    links: [],
    summary: `summary ${i}`,
    date: '2026-12-19',
    createdAt: '2026-12-19T10:00:00.000Z',
  }))
  window.localStorage.setItem(JOURNAL_KEY, JSON.stringify(entries))
  return entries
}

describe('useJournal export download sequence — TEST-033', () => {
  test('JSON: anchor attached at click, dated filename, blob parses back, revoke follows', async () => {
    const seeded = seedEntries(['Alpha', 'Beta'])
    const seen = observeDownloads()
    const { container, root } = await renderExportProbe()
    await clickById(container, 'export-json')
    await act(async () => { await sleep(20) })

    expect(seen.anchor).toBeTruthy()
    expect(seen.attachedAtClick).toBe(true)
    expect(seen.downloadName).toMatch(/^notebook-\d{4}-\d{2}-\d{2}\.json$/)
    expect(document.body.contains(seen.anchor!)).toBe(false)

    const parsed = JSON.parse(await seen.blob.text()) as Array<{ id: string }>
    expect(parsed.map((e) => e.id)).toEqual(seeded.map((e) => e.id))

    await sleep(1100)
    expect(seen.revoked).toEqual(['blob:mock-export'])
    await act(async () => { root.unmount() })
  })

  test('markdown: hostile title stays a single-line heading in the blob', async () => {
    seedEntries(['# Evil\ntitle'])
    const seen = observeDownloads()
    const { container, root } = await renderExportProbe()
    await clickById(container, 'export-md')
    await act(async () => { await sleep(20) })

    expect(seen.downloadName).toMatch(/^notebook-\d{4}-\d{2}-\d{2}\.md$/)
    const text = await seen.blob.text()
    expect(text.split('\n')[0]).toBe('## # Evil title')
    await act(async () => { root.unmount() })
  })
})

describe('useJournal chunked export — TEST-036', () => {
  test('>200 entries: yields before the blob exists, exporting flag mid-build, re-entry ignored, one complete download', async () => {
    const titles = Array.from({ length: 250 }, (_, i) => `perf036-${i}`)
    seedEntries(titles)
    const seen = observeDownloads()
    const { container, root } = await renderExportProbe()
    const btn = container.querySelector('#export-json')
    const flag = () => container.querySelector('[data-testid="exporting"]')?.textContent

    // Park the chunk yields: act() drains macrotasks, so real 0ms timers
    // would let the build finish before mid-build assertions can run.
    // Capture timer callbacks instead and release them by hand.
    const realSetTimeout = globalThis.setTimeout
    const parked: Array<() => void> = []
    const capture = (cb: () => void) => { parked.push(cb); return parked.length as unknown as ReturnType<typeof setTimeout> }
    ;(globalThis as any).setTimeout = capture
    ;(window as any).setTimeout = capture
    try {
      await act(async () => {
        btn?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
      })
      // 250 entries span two chunks: parked on the first yield, no blob yet.
      expect(seen.createCalls).toBe(0)
      expect(flag()).toBe('exporting')

      // A second click mid-build is ignored by the re-entry guard.
      await act(async () => {
        btn?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
      })
      expect(seen.createCalls).toBe(0)
      expect(parked.length).toBeGreaterThan(0)

      // Release yields until the single download lands.
      for (let i = 0; i < 6 && seen.createCalls === 0; i++) {
        const cbs = parked.splice(0)
        await act(async () => { for (const cb of cbs) cb() })
      }
      expect(seen.createCalls).toBe(1)
      expect(flag()).toBe('idle')
    } finally {
      ;(globalThis as any).setTimeout = realSetTimeout
      ;(window as any).setTimeout = realSetTimeout
    }

    const parsed = JSON.parse(await seen.blob.text()) as Array<{ title: string }>
    expect(parsed).toHaveLength(250)
    expect(parsed[0]!.title).toBe('perf036-0')
    expect(parsed[249]!.title).toBe('perf036-249')
    await act(async () => { root.unmount() })
  })
})
