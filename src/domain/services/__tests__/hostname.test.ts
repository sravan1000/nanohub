// PERF-030 — hostnameOf cache is bounded (LRU cap) and correct.
// @ts-ignore — bun:test types not in registry, runtime provides it
import { describe, expect, test } from 'bun:test'
import { HOSTNAME_CACHE_LIMIT, hostnameCacheSize, hostnameOf } from '../hostname'

describe('hostnameOf — PERF-030 bounded cache', () => {
  test('extracts hostname and strips leading www', () => {
    expect(hostnameOf('https://www.example.com/path?q=1')).toBe('example.com')
    expect(hostnameOf('https://sub.example.org/a')).toBe('sub.example.org')
  })

  test('unparseable input falls back to the raw string', () => {
    expect(hostnameOf('not a url')).toBe('not a url')
  })

  test('repeated URL does not grow the cache', () => {
    hostnameOf('https://repeat.example.com/x')
    const afterFirst = hostnameCacheSize()
    hostnameOf('https://repeat.example.com/x')
    hostnameOf('https://repeat.example.com/x')
    expect(hostnameCacheSize()).toBe(afterFirst)
    expect(hostnameCacheSize()).toBeLessThanOrEqual(HOSTNAME_CACHE_LIMIT)
  })

  test('5k distinct URLs keep the cache at the cap and answers stay correct', () => {
    for (let i = 0; i < 5000; i++) hostnameOf(`https://host${i}.example.com/p${i}`)
    expect(hostnameCacheSize()).toBe(HOSTNAME_CACHE_LIMIT)
    expect(hostnameOf('https://host4999.example.com/p4999')).toBe('host4999.example.com')
    // An evicted early URL recomputes to the same answer.
    expect(hostnameOf('https://host0.example.com/p0')).toBe('host0.example.com')
    expect(hostnameCacheSize()).toBeLessThanOrEqual(HOSTNAME_CACHE_LIMIT)
  })
})
