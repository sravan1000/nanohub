// ENG-034 — clipboard port mapping tests (fake navigator, no browser).
// @ts-ignore — bun:test types not in registry, runtime provides it
import { describe, expect, test } from 'bun:test'
import { BrowserClipboard } from '../BrowserClipboard'

function stubNavigator(dict: Record<string, unknown>, readTextImpl?: () => Promise<string>, writeTextImpl?: (t: string) => Promise<void>) {
  dict.readText = readTextImpl ?? (async () => 'pasted')
  dict.writeText = writeTextImpl ?? (async () => {})
}

describe('BrowserClipboard — ENG-034', () => {
  test('writeText true on success, false when denied', async () => {
    const c = new BrowserClipboard()
    const dict: Record<string, unknown> = {}
    stubNavigator(dict)
    ;(globalThis as any).navigator = { clipboard: dict }
    await expect(c.writeText('hi')).resolves.toBe(true)

    stubNavigator(dict, undefined, async () => { throw new Error('denied') })
    await expect(c.writeText('hi')).resolves.toBe(false)
  })

  test('readText returns the clipboard string, null when blocked', async () => {
    const c = new BrowserClipboard()
    const dict: Record<string, unknown> = {}
    stubNavigator(dict, async () => 'hello')
    ;(globalThis as any).navigator = { clipboard: dict }
    await expect(c.readText()).resolves.toBe('hello')

    stubNavigator(dict, async () => { throw new Error('denied') })
    await expect(c.readText()).resolves.toBeNull()
  })

  test('both map a missing clipboard API to null/false, never throw', async () => {
    const c = new BrowserClipboard()
    ;(globalThis as any).navigator = {}
    await expect(c.writeText('hi')).resolves.toBe(false)
    await expect(c.readText()).resolves.toBeNull()
  })
})
