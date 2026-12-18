// @ts-ignore — bun:test types not in registry, runtime provides it
import { describe, expect, test } from 'bun:test'
import { ModelService } from '../ModelService'
import type { IModelPreferences } from '../../ports/IModelPreferences'
import type { IModelProbe } from '../../ports/IModelProbe'
import type { ModelAvailability, ModelProbeResult } from '../../entities/Models'

function fakePrefs(initial: string | null = null) {
  let stored: string | null = initial
  const prefs: IModelPreferences = {
    loadSelected: () => stored,
    saveSelected: (id) => { stored = id },
  }
  return { prefs, read: () => stored }
}

function fakeProbe(results: Record<string, ModelProbeResult>, availability: Record<string, ModelAvailability> = {}) {
  const calls: string[] = []
  const probe: IModelProbe = {
    probeModel: async (id) => {
      calls.push(id)
      return results[id] ?? { ok: false, detail: 'no stub' }
    },
    modelAvailability: async (id) => availability[id] ?? 'not-here',
  }
  return { probe, calls }
}

describe('ModelService — test once, then selected', () => {
  test('passing probe selects and persists the model', async () => {
    const { prefs, read } = fakePrefs()
    const { probe } = fakeProbe({ 'gemini-nano': { ok: true, detail: 'works' } })
    const svc = new ModelService(probe, prefs)
    const res = await svc.testAndSelect('gemini-nano')
    expect(res.ok).toBe(true)
    expect(res.selectedModelId).toBe('gemini-nano')
    expect(read()).toBe('gemini-nano')
    expect(svc.getSelectedModelId()).toBe('gemini-nano')
  })

  test('failed probe selects nothing', async () => {
    const { prefs, read } = fakePrefs()
    const { probe } = fakeProbe({ 'gemini-nano': { ok: false, detail: 'not here' } })
    const svc = new ModelService(probe, prefs)
    const res = await svc.testAndSelect('gemini-nano')
    expect(res.ok).toBe(false)
    expect(res.detail).toBe('not here')
    expect(res.selectedModelId).toBeNull()
    expect(read()).toBeNull()
  })

  test('failed probe keeps a previous selection untouched', async () => {
    const { prefs, read } = fakePrefs('offline-basics')
    const { probe } = fakeProbe({ 'gemini-nano': { ok: false, detail: 'still downloading' } })
    const svc = new ModelService(probe, prefs)
    const res = await svc.testAndSelect('gemini-nano')
    expect(res.ok).toBe(false)
    expect(res.selectedModelId).toBe('offline-basics')
    expect(read()).toBe('offline-basics')
  })

  test('unknown model id never probes and never selects', async () => {
    const { prefs, read } = fakePrefs()
    const { probe, calls } = fakeProbe({})
    const svc = new ModelService(probe, prefs)
    const res = await svc.testAndSelect('mystery-model')
    expect(res.ok).toBe(false)
    expect(res.selectedModelId).toBeNull()
    expect(calls).toEqual([])
    expect(read()).toBeNull()
  })

  test('garbage stored selection reads as none', () => {
    const { prefs } = fakePrefs('mystery-model')
    const { probe } = fakeProbe({})
    expect(new ModelService(probe, prefs).getSelectedModelId()).toBeNull()
  })

  test('availability passes through for catalog ids, not-here otherwise', async () => {
    const { prefs } = fakePrefs()
    const { probe } = fakeProbe({}, { 'gemini-nano': 'downloadable' })
    const svc = new ModelService(probe, prefs)
    expect(await svc.availability('gemini-nano')).toBe('downloadable')
    expect(await svc.availability('mystery-model')).toBe('not-here')
  })

  test('catalog lists both models with stable ids', () => {
    const { prefs } = fakePrefs()
    const { probe } = fakeProbe({})
    expect(new ModelService(probe, prefs).listModels().map((m) => m.id)).toEqual(['gemini-nano', 'offline-basics'])
  })
})
