import { MODEL_OPTIONS, normalizeModelId, type ModelAvailability, type ModelOption } from '../entities/Models'
import type { IModelPreferences } from '../ports/IModelPreferences'
import type { IModelProbe } from '../ports/IModelProbe'

export interface TestAndSelectResult {
  ok: boolean
  detail: string
  /** Selection after the attempt — a failed test never holds or drops one. */
  selectedModelId: string | null
}

/**
 * The one path to selecting a model: probe first, persist only on pass.
 * A failed test keeps any previously selected model untouched.
 */
export class ModelService {
  constructor(
    private readonly probe: IModelProbe,
    private readonly prefs: IModelPreferences,
  ) {}

  listModels(): ModelOption[] {
    return [...MODEL_OPTIONS]
  }

  getSelectedModelId(): string | null {
    return normalizeModelId(this.prefs.loadSelected())
  }

  async availability(id: string): Promise<ModelAvailability> {
    if (!normalizeModelId(id)) return 'not-here'
    return this.probe.modelAvailability(id)
  }

  async testAndSelect(id: string, onProgress?: (detail: string) => void): Promise<TestAndSelectResult> {
    const valid = normalizeModelId(id)
    if (!valid) {
      return { ok: false, detail: 'that model is not here.', selectedModelId: this.getSelectedModelId() }
    }
    const result = await this.probe.probeModel(valid, onProgress)
    if (result.ok) this.prefs.saveSelected(valid)
    return { ok: result.ok, detail: result.detail, selectedModelId: this.getSelectedModelId() }
  }
}
