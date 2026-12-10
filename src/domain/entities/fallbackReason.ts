import type { NanoState } from './NanoTypes'

/**
 * User-perspective reason a fallback happened. Deliberately NOT the adapter's
 * raw `status.message` — those strings carry dev jargon (build names, APIs)
 * that must never reach a user face. Map the state to a plain sentence.
 */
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
