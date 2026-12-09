// @ts-ignore — bun:test types not in registry, runtime provides it
import { describe, expect, test } from 'bun:test'
import { applyAction, emptyProfile, levelForXp, progressForXp } from '../../domain/entities/Gamification'

describe('gamification core', () => {
  test('level thresholds and progress', () => {
    expect(levelForXp(0)).toBe(1)
    expect(levelForXp(49)).toBe(1)
    expect(levelForXp(50)).toBe(2)
    expect(levelForXp(150)).toBe(3)
    const p = progressForXp(75)
    expect(p.level).toBe(2)
    expect(p.current).toBe(50)
    expect(p.next).toBe(150)
    expect(p.pct).toBe(25)
  })

  test('first visit starts a 1-day streak and same-day repeat keeps it', () => {
    const p0 = emptyProfile()
    const r1 = applyAction(p0, { xp: 10 }, '2026-12-09')
    expect(r1.profile.streak).toBe(1)
    expect(r1.profile.xp).toBe(10)
    const r2 = applyAction(r1.profile, { xp: 5 }, '2026-12-09')
    expect(r2.profile.streak).toBe(1)
    expect(r2.profile.xp).toBe(15)
  })

  test('consecutive day increments streak, gap resets to 1', () => {
    let p = applyAction(emptyProfile(), { xp: 10 }, '2026-12-09').profile
    p = applyAction(p, { xp: 10 }, '2026-12-10').profile
    expect(p.streak).toBe(2)
    p = applyAction(p, { xp: 10 }, '2026-12-10').profile
    expect(p.streak).toBe(2)
    p = applyAction(p, { xp: 10 }, '2026-12-12').profile
    expect(p.streak).toBe(1)
  })

  test('level up, achievement once, quest completion adds quest xp', () => {
    let p = { ...emptyProfile(), xp: 45 }
    const r = applyAction(p, { xp: 10, achievement: 'first-note', questId: 'q-note' }, '2026-12-09')
    expect(r.levelUp).toBe(true)
    expect(r.achievement).toBe('first-note')
    expect(r.questDone).toBe('q-note')
    expect(r.profile.xp).toBe(45 + 10 + 8)
    const again = applyAction(r.profile, { xp: 10, achievement: 'first-note', questId: 'q-note' }, '2026-12-09')
    expect(again.achievement).toBeNull()
    expect(again.questDone).toBeNull()
    p = r.profile
    expect(p.unlocked).toContain('first-note')
  })

  test('3-day streak unlocks streak-3', () => {
    let p = applyAction(emptyProfile(), { xp: 5 }, '2026-12-09').profile
    p = applyAction(p, { xp: 5 }, '2026-12-10').profile
    const r = applyAction(p, { xp: 5 }, '2026-12-11')
    expect(r.streakMilestone).toBe('streak-3')
    expect(r.profile.unlocked).toContain('streak-3')
  })
})
