// TEST-034 — stop-generation late-result race pins (no browser needed).
// Mirrors useChat's sendText flow: start send → stop mid-flight → hanging
// Nano prompt resolves late → result must be dropped; next send works.
// @ts-ignore — bun:test types not in registry, runtime provides it
import { describe, expect, test } from 'bun:test'
import { GenerationGuard } from '../generationGuard'

function deferred<T = void>() {
  let resolve!: (v: T) => void
  const promise = new Promise<T>((res) => { resolve = res })
  return { promise, resolve }
}

// Minimal model of sendText's await/stop/check sequence against the guard.
async function runSend(guard: GenerationGuard, hanging: ReturnType<typeof deferred<string>>): Promise<string | null> {
  const generation = guard.start()
  const answer = await hanging.promise
  if (!guard.isCurrent(generation)) return null
  return answer
}

describe('GenerationGuard — stop race (TEST-034)', () => {
  test('stop mid-flight drops the late result', async () => {
    const guard = new GenerationGuard()
    const hanging = deferred<string>()
    const pending = runSend(guard, hanging)
    guard.stop()
    hanging.resolve('late answer')
    await expect(pending).resolves.toBeNull()
  })

  test('first token is current until stop, stale after', () => {
    const guard = new GenerationGuard()
    const gen = guard.start()
    expect(guard.isCurrent(gen)).toBe(true)
    guard.stop()
    expect(guard.isCurrent(gen)).toBe(false)
  })

  test('a send started after stop works normally', async () => {
    const guard = new GenerationGuard()
    const first = deferred<string>()
    const firstSend = runSend(guard, first)
    guard.stop()
    first.resolve('stale')
    await expect(firstSend).resolves.toBeNull()

    const second = deferred<string>()
    const secondSend = runSend(guard, second)
    second.resolve('fresh answer')
    await expect(secondSend).resolves.toBe('fresh answer')
  })

  test('two overlapping sends: only the newest lands', async () => {
    const guard = new GenerationGuard()
    const a = deferred<string>()
    const b = deferred<string>()
    const sendA = runSend(guard, a)
    const sendB = runSend(guard, b)
    a.resolve('older')
    b.resolve('newer')
    await expect(sendA).resolves.toBeNull()
    await expect(sendB).resolves.toBe('newer')
  })

  test('tokens are monotonic across start/stop', () => {
    const guard = new GenerationGuard()
    const g1 = guard.start()
    guard.stop()
    const g2 = guard.start()
    expect(g2).toBeGreaterThan(g1)
    expect(guard.isCurrent(g1)).toBe(false)
    expect(guard.isCurrent(g2)).toBe(true)
  })
})
