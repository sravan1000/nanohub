// TEST-034 — speech decision-core pins (fake results, no browser).
// @ts-ignore — bun:test types not in registry, runtime provides it
import { describe, expect, test } from 'bun:test'
import {
  MAX_RESTARTS,
  MEETING_DETECT_MIN_WORDS,
  SILENCE_AUTO_STOP_MS,
  foldResults,
  isCancelVoiceCommand,
  isSilenceDue,
  normalizeSilenceTimeoutMs,
  restartDelay,
  shouldRestart,
  shouldTriggerMeetingPrompt,
} from '../speechCore'

describe('speechCore — restart budget (TEST-034)', () => {
  test('budget allows restarts below the cap, idles at it', () => {
    expect(shouldRestart(0, true)).toBe(true)
    expect(shouldRestart(MAX_RESTARTS - 1, true)).toBe(true)
    expect(shouldRestart(MAX_RESTARTS, true)).toBe(false)
    expect(shouldRestart(MAX_RESTARTS + 1, true)).toBe(false)
  })

  test('unwanted listening never restarts', () => {
    expect(shouldRestart(0, false)).toBe(false)
  })

  test('backoff grows per restart and caps at 1500ms', () => {
    expect(restartDelay(1)).toBe(250)
    expect(restartDelay(2)).toBe(500)
    expect(restartDelay(6)).toBe(1500)
    expect(restartDelay(20)).toBe(1500)
  })
})

describe('speechCore — result folding (TEST-034)', () => {
  test('unseen finals fold, seen ones do not', () => {
    const results = [
      { isFinal: true, transcript: 'hello' },
      { isFinal: false, transcript: 'wor' },
      { isFinal: true, transcript: 'world' },
    ]
    const first = foldResults(results, -1)
    expect(first.newFinals).toEqual(['hello', 'world'])
    expect(first.interim).toBe('wor')
    expect(first.newLastFolded).toBe(2)
    // Re-folding the same snapshot adds nothing.
    const again = foldResults(results, first.newLastFolded)
    expect(again.newFinals).toEqual([])
  })

  test('empty final transcripts never enter the accumulation', () => {
    const out = foldResults([{ isFinal: true, transcript: '   ' }], -1)
    expect(out.newFinals).toEqual([])
  })

  test('interim is the last non-final transcript', () => {
    const out = foldResults([
      { isFinal: false, transcript: 'a' },
      { isFinal: false, transcript: 'ab' },
      { isFinal: true, transcript: 'ab' },
    ], -1)
    expect(out.interim).toBe('ab')
  })
})

describe('speechCore — silence condition (TEST-034)', () => {
  test('due only after the full silent window', () => {
    const last = 1_000_000
    expect(isSilenceDue(last + SILENCE_AUTO_STOP_MS - 1, last)).toBe(false)
    expect(isSilenceDue(last + SILENCE_AUTO_STOP_MS, last)).toBe(true)
    expect(isSilenceDue(last + SILENCE_AUTO_STOP_MS + 50_000, last)).toBe(true)
  })

  test('normalizeSilenceTimeoutMs keeps valid presets and falls back safely', () => {
    expect(normalizeSilenceTimeoutMs(15000)).toBe(15000)
    expect(normalizeSilenceTimeoutMs(30000)).toBe(30000)
    expect(normalizeSilenceTimeoutMs(999)).toBe(SILENCE_AUTO_STOP_MS)
    expect(normalizeSilenceTimeoutMs(undefined)).toBe(SILENCE_AUTO_STOP_MS)
  })

  test('shouldTriggerMeetingPrompt respects min words, open prompt, and cooldown', () => {
    const now = 100_000
    expect(shouldTriggerMeetingPrompt(MEETING_DETECT_MIN_WORDS - 1, false, 0, now)).toBe(false)
    expect(shouldTriggerMeetingPrompt(MEETING_DETECT_MIN_WORDS, false, 0, now)).toBe(true)
    expect(shouldTriggerMeetingPrompt(MEETING_DETECT_MIN_WORDS + 5, true, 0, now)).toBe(false)
    expect(shouldTriggerMeetingPrompt(MEETING_DETECT_MIN_WORDS + 5, false, now + 5000, now)).toBe(false)
    expect(shouldTriggerMeetingPrompt(MEETING_DETECT_MIN_WORDS + 5, false, now - 1, now)).toBe(true)
  })

  test('isCancelVoiceCommand matches natural spoken cancel phrases', () => {
    expect(isCancelVoiceCommand("don't do it")).toBe(true)
    expect(isCancelVoiceCommand('please do not record this')).toBe(true)
    expect(isCancelVoiceCommand('never mind')).toBe(true)
    expect(isCancelVoiceCommand('cancel recording')).toBe(true)
    expect(isCancelVoiceCommand('let us review the quarterly roadmap')).toBe(false)
  })
})
