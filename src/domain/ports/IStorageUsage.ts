// CRIT-019 — storage picture behind a port so Settings never touches
// localStorage directly (AGENTS §3). The adapter scans this app's own
// `nano-hub:` keys; the domain service groups them per collection.
export interface StorageUsageEntry {
  id: 'notebook' | 'chat' | 'summary' | 'export' | 'other'
  label: string
  bytes: number
}

export interface IStorageUsage {
  usage(): StorageUsageEntry[]
}
