import { emptyProfile, type GamificationProfile } from '../../domain/entities/Gamification'
import type { IGamificationRepository } from '../../domain/ports/IGamificationRepository'

const KEY = 'nano-hub:gamification:v1'

function safeParse(raw: string | null): GamificationProfile {
  if (!raw) return emptyProfile()
  try {
    const parsed = JSON.parse(raw) as Partial<GamificationProfile>
    return { ...emptyProfile(), ...parsed, unlocked: Array.isArray(parsed.unlocked) ? parsed.unlocked : [] }
  } catch {
    return emptyProfile()
  }
}

export class LocalStorageGamificationRepository implements IGamificationRepository {
  loadProfile(): GamificationProfile {
    try {
      return safeParse(localStorage.getItem(KEY))
    } catch {
      return emptyProfile()
    }
  }

  saveProfile(profile: GamificationProfile): { ok: boolean; error?: string } {
    try {
      localStorage.setItem(KEY, JSON.stringify(profile))
      return { ok: true }
    } catch (e: unknown) {
      return { ok: false, error: e instanceof Error ? e.message : 'Save failed' }
    }
  }
}
