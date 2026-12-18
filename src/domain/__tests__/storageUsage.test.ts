// @ts-ignore — bun:test types not in registry, runtime provides it
import { describe, expect, test } from 'bun:test'
import { formatStorageBytes, groupStorageUsage, STORAGE_QUOTA_BYTES, summarizeStorageUsage } from '../services/storageUsage'

// CRIT-019 — storage meter math: grouping per collection, quota percent,
// human sizes. The adapter scan itself is browser-only; everything that
// decides what Settings shows is pinned here.
describe('storageUsage — CRIT-019', () => {
  test('groups keys per collection and charges UTF-16 bytes', () => {
    const entries = groupStorageUsage([
      { key: 'nano-hub:journal:v1', valueLength: 100 },
      { key: 'nano-hub:journal:draft:v1', valueLength: 50 },
      { key: 'nano-hub:chat:sessions:v1', valueLength: 1000 },
      { key: 'nano-hub:chat:sessions:backup:v1', valueLength: 500 },
      { key: 'nano-hub:summary:recordings:v1', valueLength: 200 },
      { key: 'nano-hub:video:v1', valueLength: 50 },
      { key: 'nano-hub:theme:v1', valueLength: 5 },
    ])
    const byId = Object.fromEntries(entries.map((e) => [e.id, e.bytes]))
    expect(byId.notebook).toBe(('nano-hub:journal:v1'.length + 100) * 2 + ('nano-hub:journal:draft:v1'.length + 50) * 2)
    expect(byId.chat).toBeGreaterThan(byId.notebook)
    expect(byId.summary).toBeGreaterThan(0)
    expect(byId.export).toBe(('nano-hub:video:v1'.length + 50) * 2)
    expect(byId.other).toBeGreaterThan(0)
    // Largest first.
    expect(entries[0]!.id).toBe('chat')
  })

  test('empty storage still returns all five groups at zero', () => {
    const entries = groupStorageUsage([])
    expect(entries).toHaveLength(5)
    expect(entries.every((e) => e.bytes === 0)).toBe(true)
    expect(summarizeStorageUsage(entries)).toEqual({ totalBytes: 0, percent: 0 })
  })

  test('percent is of the ~5 MB quota and clamps at 100', () => {
    const half = summarizeStorageUsage([{ id: 'chat', label: 'chat', bytes: STORAGE_QUOTA_BYTES / 2 }])
    expect(half.percent).toBe(50)
    const over = summarizeStorageUsage([{ id: 'chat', label: 'chat', bytes: STORAGE_QUOTA_BYTES * 3 }])
    expect(over.percent).toBe(100)
    expect(over.totalBytes).toBe(STORAGE_QUOTA_BYTES * 3)
  })

  test('formatStorageBytes stays plain at every scale', () => {
    expect(formatStorageBytes(0)).toBe('0 B')
    expect(formatStorageBytes(512)).toBe('512 B')
    expect(formatStorageBytes(2048)).toBe('2.0 KB')
    expect(formatStorageBytes(1500 * 1024)).toBe('1.5 MB')
  })
})
