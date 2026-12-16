import type { ISummarySettingsRepository } from '../../domain/ports/ISummarySettingsRepository'
import { STORAGE_KEYS } from '../persistence/keys'

// ENG-029 — adapter owns summary lang/share/handoff localStorage keys.
export class LocalStorageSummarySettings implements ISummarySettingsRepository {
  loadLang(): string {
    try {
      return localStorage.getItem(STORAGE_KEYS.SUMMARY_LANG) || 'en-US'
    } catch {
      return 'en-US'
    }
  }

  saveLang(lang: string): void {
    try {
      localStorage.setItem(STORAGE_KEYS.SUMMARY_LANG, lang)
    } catch {
      // noop — private mode
    }
  }

  saveHandoff(payload: { text: string; from: string }): void {
    try {
      localStorage.setItem(STORAGE_KEYS.HANDOFF, JSON.stringify(payload))
    } catch {
      // storage unavailable — chat opens with empty box
    }
  }

  saveShare(token: string): void {
    try {
      localStorage.setItem(STORAGE_KEYS.SUMMARY_SHARE, token)
    } catch {
      // noop
    }
  }
}
