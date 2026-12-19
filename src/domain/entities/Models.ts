// The models the user can pick in settings. Ids are stable storage values;
// titles/descriptions are calm lowercase settings copy, never dev jargon.
export interface ModelOption {
  id: string
  title: string
  desc: string
  /** Short lowercase capability tags shown calmly beside the model name. */
  badges?: string[]
  /** Approximate download size hint for local models (plain copy). */
  sizeHint?: string
}

export const MODEL_OPTIONS: ModelOption[] = [
  {
    id: 'gemini-nano',
    title: 'gemini nano',
    desc: "google's built-in model, running right here in chrome desktop on this device.",
    badges: ['chrome desktop', 'built-in'],
  },
  {
    id: 'edge-phi',
    title: 'phi-4-mini (edge)',
    desc: "microsoft edge's built-in on-device model via the browser prompt api.",
    badges: ['edge', 'built-in'],
  },
  {
    id: 'firefox-ai',
    title: 'firefox built-in ai',
    desc: "checks for mozilla firefox's built-in language model api on this device.",
    badges: ['firefox', 'built-in'],
  },
  {
    id: 'smollm2-360m',
    title: 'smollm2 mini',
    desc: 'compact open model made for phones and any browser. downloads once to this device, then answers offline — ideal for mobile chrome, safari, and firefox.',
    badges: ['mobile friendly', 'any browser'],
    sizeHint: '~250 MB',
  },
  {
    id: 'qwen2.5-0.5b',
    title: 'qwen mini',
    desc: 'light multilingual open model that downloads once to this device and runs in mobile chrome, firefox, edge, and safari.',
    badges: ['mobile friendly', 'multilingual'],
    sizeHint: '~380 MB',
  },
  {
    id: 'qwen2.5-1.5b',
    title: 'qwen',
    desc: 'an open model that downloads once to this device, then answers here. works in any browser. nothing is selected until its test passes.',
    badges: ['desktop', 'any browser'],
    sizeHint: '~950 MB',
  },
  {
    id: 'offline-basics',
    title: 'offline basics',
    desc: 'simple built-in matching over your own notes. no download, works in any browser and phone.',
    badges: ['instant', 'no download'],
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
