// GLOBAL-039 — the download anchor must be attached to the document at
// click time: Firefox silently ignores clicks on never-attached anchors
// (ENG-002, pinned for the notebook export in TEST-033). happy-dom covers
// the sequence directly.
// @ts-ignore — bun:test types not in registry, runtime provides it
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'bun:test'
import { GlobalRegistrator } from '@happy-dom/global-registrator'
import { triggerAnchorDownload } from '../downloadAnchor'

beforeAll(() => {
  GlobalRegistrator.register()
})

afterAll(() => {
  GlobalRegistrator.unregister()
})

// Captured lazily: module scope runs before GlobalRegistrator.register().
let realClick: typeof window.HTMLAnchorElement.prototype.click | undefined

afterEach(() => {
  if (realClick) window.HTMLAnchorElement.prototype.click = realClick
  realClick = undefined
})

describe('triggerAnchorDownload — GLOBAL-039', () => {
  test('clicks a DOM-attached anchor with the right href/download, then removes it', () => {
    let seen: { attached: boolean; href: string; download: string; anchor: HTMLAnchorElement | null } = {
      attached: false, href: '', download: '', anchor: null,
    }
    realClick = window.HTMLAnchorElement.prototype.click
    window.HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) {
      seen = {
        attached: document.body.contains(this),
        href: this.getAttribute('href') ?? '',
        download: this.download,
        anchor: this,
      }
    }

    triggerAnchorDownload('blob:mock-file', 'exports-2026-12-19.json')

    expect(seen.attached).toBe(true)
    expect(seen.href).toBe('blob:mock-file')
    expect(seen.download).toBe('exports-2026-12-19.json')
    expect(seen.anchor).toBeTruthy()
    expect(document.body.contains(seen.anchor!)).toBe(false)
  })
})
