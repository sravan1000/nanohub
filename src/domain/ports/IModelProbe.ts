import type { ModelAvailability, ModelProbeResult } from '../entities/Models'

// Live model checks, implemented by NanoAdapter (the only place allowed to
// touch window.LanguageModel). Kept separate from INanoService so existing
// nano stubs stay untouched.
export interface IModelProbe {
  modelAvailability(id: string): Promise<ModelAvailability>
  /** onProgress carries human progress lines (e.g. a first-time model download). */
  probeModel(id: string, onProgress?: (detail: string) => void): Promise<ModelProbeResult>
}
