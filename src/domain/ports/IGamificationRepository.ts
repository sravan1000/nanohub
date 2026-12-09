import type { GamificationProfile } from '../entities/Gamification'

export interface IGamificationRepository {
  loadProfile(): GamificationProfile
  saveProfile(profile: GamificationProfile): { ok: boolean; error?: string }
}
