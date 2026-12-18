import type { NanoState } from './NanoTypes'

/**
 * User-perspective reason a fallback happened. Deliberately NOT the adapter's
 * raw `status.message` — those strings carry dev jargon (build names, APIs)
 * that must never reach a user face. Map the state to a plain sentence.
 */
/**
 * PROD-031 — honest reason when a fallback produced no notebook grounding.
 * Never claims "from your notebook" when no note was used.
 */
export function fallbackNoMatchReason(): string {
  return 'Nano isn’t ready yet — I couldn’t find a matching note for that. Try asking about something in your notes, or add the note first.'
}

/**
 * ENG-033 — one grounding path, no adapter jargon on any face. Raw
 * `NanoAdapter`/repository messages (`chrome://flags…`, `Session not
 * found`, `Save failed`, `No Nano session API…`) are mapped to plain
 * user sentences here, at the service boundary — never string-patched
 * in the composer. Unknown messages pass through unchanged.
 */
export function userFacingError(msg: string): string {
  if (/chrome:\/\/flags|no nano session api|session not found|message not found/i.test(msg)) {
    return 'that chat is gone or not ready yet — start a new one and try again'
  }
  // CRIT-048 — raw DOMException quota text ("Failed to execute 'setItem'
  // on 'Storage': … exceeded the quota") must never reach a user face;
  // notebook/summary/chat all map storage failures through here.
  if (/quotaexceeded|failed to execute 'setitem'|exceeded the quota|storage is full/i.test(msg)) {
    return 'couldn’t save — this device’s storage is full. Export or delete older items, then try again.'
  }
  if (/save failed|storage quota exceeded|could not save/i.test(msg)) {
    return 'couldn’t save — your messages are kept in memory, tap Retry when storage is free'
  }
  if (/service not running|no nano/i.test(msg)) {
    return 'Nano isn’t ready yet — your message is queued until it is'
  }
  return msg
}

export function fallbackReason(state: NanoState | undefined): string {
  switch (state) {
    case 'available':
      return 'Nano hiccuped, so this came from your notebook'
    case 'downloadable':
      return 'Nano isn\u2019t ready yet \u2014 this came from your notebook'
    case 'downloading':
      return 'Nano is still getting ready \u2014 this came from your notebook'
    case 'unavailable':
    case 'unsupported':
      return 'Nano isn\u2019t available in this browser \u2014 this came from your notebook'
    case 'checking':
      return 'Nano is still checking \u2014 this came from your notebook'
    case 'error':
    default:
      return 'Nano couldn\u2019t answer \u2014 this came from your notebook'
  }
}
