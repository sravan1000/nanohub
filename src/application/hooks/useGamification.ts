import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ACHIEVEMENTS,
  applyAction,
  emptyProfile,
  progressForXp,
  questsForApp,
  todayKey,
  type AwardInput,
  type AwardResult,
  type GamificationProfile,
} from '../../domain/entities/Gamification'
import { getContainer } from '../container'

export interface RewardEvent {
  id: number
  title: string
  detail: string
}

function loadSafe(): GamificationProfile {
  try {
    return getContainer().gamificationRepo.loadProfile()
  } catch {
    return emptyProfile()
  }
}

let eventSeq = 0

export function useGamification() {
  const [profile, setProfile] = useState<GamificationProfile>(loadSafe)
  const [event, setEvent] = useState<RewardEvent | null>(null)
  const profileRef = useRef(profile)
  profileRef.current = profile

  // Stamp today's visit: give at least a tiny bit of xp for showing up so
  // the streak visibly moves without needing an action.
  useEffect(() => {
    const day = todayKey()
    if (loadSafe().lastActiveDay !== day) {
      const result = applyAction(profileRef.current, { xp: 0 }, day)
      profileRef.current = result.profile
      setProfile(result.profile)
      try {
        getContainer().gamificationRepo.saveProfile(result.profile)
      } catch { /* localStorage unavailable — keep in-memory */ }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const award = useCallback((input: AwardInput): AwardResult => {
    const day = todayKey()
    const result = applyAction(profileRef.current, input, day)
    profileRef.current = result.profile
    setProfile(result.profile)
    try {
      getContainer().gamificationRepo.saveProfile(result.profile)
    } catch { /* keep playing in-memory */ }

    const evs: RewardEvent[] = []
    if (result.levelUp) {
      evs.push({ id: ++eventSeq, title: `level ${progressForXp(result.profile.xp).level}`, detail: 'nicely done' })
    }
    if (result.achievement) {
      const def = ACHIEVEMENTS.find((a) => a.id === result.achievement)
      if (def) evs.push({ id: ++eventSeq, title: def.title, detail: def.hint })
    }
    if (result.questDone) {
      evs.push({ id: ++eventSeq, title: 'quest done', detail: 'keep going' })
    }
    if (evs.length) {
      const [first, ...rest] = evs
      setEvent(first!)
      // chain the rest quickly so nothing is swallowed
      rest.forEach((e, i) => {
        window.setTimeout(() => setEvent(e), 1900 * (i + 1))
      })
    }
    return result
  }, [])

  const dismissEvent = useCallback(() => setEvent(null), [])

  return {
    profile,
    progress: progressForXp(profile.xp),
    quests: questsForApp(),
    award,
    event,
    dismissEvent,
  }
}
