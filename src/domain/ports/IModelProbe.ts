import type { ModelAvailability, ModelProbeResult } from '../entities/Models'

// Live model checks, implemented by NanoAdapter (the only place allowed to
// touch window.LanguageModel). Kept separate from INanoService so existing
// nano stubs stay untouched.
export interface IModelProbe {
  modelAvailability(id: string): Promise<ModelAvailability>
  probeModel(id: string): Promise<ModelProbeResult>
}
