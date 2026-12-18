// Selected-model persistence behind a port so presentation never touches
// localStorage directly (AGENTS §3). A selection is written only after the
// model passes its one-time test (ModelService.testAndSelect).
export interface IModelPreferences {
  loadSelected(): string | null
  saveSelected(id: string): void
}
