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

  loadSilenceTimeoutMs(): number {
    try {
      const raw = Number(localStorage.getItem(STORAGE_KEYS.SUMMARY_SILENCE_MS))
      if ([15000, 30000, 60000, 120000, 300000].includes(raw)) return raw
      return 30000
    } catch {
      return 30000
    }
  }

  saveSilenceTimeoutMs(ms: number): boolean {
    try {
      localStorage.setItem(STORAGE_KEYS.SUMMARY_SILENCE_MS, String(ms))
      return true
    } catch {
      return false
    }
  }

  loadAutoListen(): boolean {
    try {
      return localStorage.getItem(STORAGE_KEYS.SUMMARY_AUTO_LISTEN) === '1'
    } catch {
      return false
    }
  }

  saveAutoListen(enabled: boolean): boolean {
    try {
      localStorage.setItem(STORAGE_KEYS.SUMMARY_AUTO_LISTEN, enabled ? '1' : '0')
      return true
    } catch {
      return false
    }
  }

  loadAutoStartOnTimer(): boolean {
    try {
      const val = localStorage.getItem(STORAGE_KEYS.SUMMARY_AUTO_START)
      // Default ON so once a user explicitly enables Auto-listen, voice
      // detection starts transcribing after the 10s countdown unless cancelled.
      if (val === null) return true
      return val === '1'
    } catch {
      return true
    }
  }

  saveAutoStartOnTimer(enabled: boolean): boolean {
    try {
      localStorage.setItem(STORAGE_KEYS.SUMMARY_AUTO_START, enabled ? '1' : '0')
      return true
    } catch {
      return false
    }
  }
}
