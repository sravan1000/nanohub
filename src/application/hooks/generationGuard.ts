// TEST-034 — pure generation-token guard for chat sends (no React).
// `useChat` awaits Nano across session switches and Stop presses; this
// guard is the single decision point for whether a late result may land.
// Extracted so the stop race is unit-testable without a DOM renderer.
export class GenerationGuard {
  #gen = 0

  /** Begin a send: mints a fresh token and invalidates any earlier one. */
  start(): number {
    this.#gen += 1
    return this.#gen
  }

  /** True only for the newest token — every older generation is stale. */
  isCurrent(gen: number): boolean {
    return gen === this.#gen
  }

  /** Stop button: invalidates the in-flight send without minting a token. */
  stop(): void {
    this.#gen += 1
  }
}
