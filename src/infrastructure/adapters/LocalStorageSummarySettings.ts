import type { ISummarySettingsRepository } from '../../domain/ports/ISummarySettingsRepository'
import { STORAGE_KEYS } from '../persistence/keys'

// ENG-029 — adapter owns summary lang/template/handoff localStorage keys.
const SUMMARY_TEMPLATES = ['free', 'standup', 'idea', '1:1'] as const
export class LocalStorageSummarySettings implements ISummarySettingsRepository {
  loadLang(): string {
    try {
      return localStorage.getItem(STORAGE_KEYS.SUMMARY_LANG) || 'en-US'
    } catch {
      return 'en-US'
    }
  }

  saveLang(lang: string): boolean {
    try {
      localStorage.setItem(STORAGE_KEYS.SUMMARY_LANG, lang)
      return true
    } catch {
      // private mode / quota — reported as false (ENG-036) so the caller
      // can tell the user instead of silently reverting next launch.
      return false
    }
  }

  saveHandoff(payload: { text: string; from: string }): void {
    try {
      localStorage.setItem(STORAGE_KEYS.HANDOFF, JSON.stringify(payload))
    } catch {
      // storage unavailable — chat opens with empty box
    }
  }

  loadTemplate(): string {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.SUMMARY_TEMPLATE)
      return saved && (SUMMARY_TEMPLATES as readonly string[]).includes(saved) ? saved : 'free'
    } catch {
      return 'free'
    }
  }

  saveTemplate(template: string): void {
    try {
      localStorage.setItem(STORAGE_KEYS.SUMMARY_TEMPLATE, template)
    } catch {
      // noop — private mode
    }
  }
}
