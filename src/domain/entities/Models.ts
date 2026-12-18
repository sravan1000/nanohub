// The models the user can pick in settings. Ids are stable storage values;
// titles/descriptions are calm lowercase settings copy, never dev jargon.
export interface ModelOption {
  id: string
  title: string
  desc: string
}

export const MODEL_OPTIONS: ModelOption[] = [
  {
    id: 'gemini-nano',
    title: 'gemini nano',
    desc: "google's model, running right here in chrome on this device.",
  },
  {
    id: 'offline-basics',
    title: 'offline basics',
    desc: 'simple built-in matching over your own notes. no download, works in any browser.',
  },
]

export type ModelAvailability = 'available' | 'downloadable' | 'not-here'

export interface ModelProbeResult {
  ok: boolean
  detail: string
}

/** Stored ids fail closed: anything not in the catalog means "no model". */
export function normalizeModelId(value: string | null | undefined): string | null {
  if (value && MODEL_OPTIONS.some((m) => m.id === value)) return value
  return null
}

export function modelTitle(id: string | null): string | null {
  if (!id) return null
  return MODEL_OPTIONS.find((m) => m.id === id)?.title ?? null
}
