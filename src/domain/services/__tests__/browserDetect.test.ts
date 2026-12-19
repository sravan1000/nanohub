// @ts-ignore — bun:test types not in registry, runtime provides it
import { describe, expect, test } from 'bun:test'
import { detectBrowserProfile } from '../browserDetect'

describe('detectBrowserProfile — multi-browser and mobile model recommendations', () => {
  test('chrome mobile recommends compact mobile models instead of gemini nano', () => {
    const profile = detectBrowserProfile('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36')
    expect(profile.family).toBe('chrome-mobile')
    expect(profile.isMobile).toBe(true)
    expect(profile.recommendedModelIds).toContain('smollm2-360m')
    expect(profile.recommendedModelIds).not.toContain('gemini-nano')
    expect(profile.note).toMatch(/mobile chrome/i)
  })

  test('chrome desktop recommends gemini nano', () => {
    const profile = detectBrowserProfile('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36')
    expect(profile.family).toBe('chrome-desktop')
    expect(profile.isMobile).toBe(false)
    expect(profile.recommendedModelIds[0]).toBe('gemini-nano')
  })

  test('microsoft edge desktop recommends phi-4-mini', () => {
    const profile = detectBrowserProfile('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0')
    expect(profile.family).toBe('edge')
    expect(profile.isMobile).toBe(false)
    expect(profile.recommendedModelIds[0]).toBe('edge-phi')
  })

  test('firefox desktop recommends on-device open models that run in firefox', () => {
    const profile = detectBrowserProfile('Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0')
    expect(profile.family).toBe('firefox')
    expect(profile.recommendedModelIds).toContain('smollm2-360m')
    expect(profile.note).toMatch(/firefox/i)
  })

  test('safari mobile detects mobile and recommends lightweight options', () => {
    const profile = detectBrowserProfile('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1')
    expect(profile.family).toBe('safari-mobile')
    expect(profile.isMobile).toBe(true)
    expect(profile.recommendedModelIds).toContain('smollm2-360m')
  })
})
