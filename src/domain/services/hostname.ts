/**
 * PERF-030 — display hostname for a URL, memoized in a bounded LRU.
 * The cache previously lived module-level in NoteBook.tsx and grew for
 * every URL ever rendered — a long-lived tab importing large backups
 * leaked entries for URLs never seen again. Cap 500 with
 * least-recently-used eviction (Map insertion order; hits refresh).
 */
export const HOSTNAME_CACHE_LIMIT = 500

const hostnameCache = new Map<string, string>()

export function hostnameCacheSize(): number {
  return hostnameCache.size
}

export function hostnameOf(url: string): string {
  const hit = hostnameCache.get(url)
  if (hit !== undefined) {
    // Refresh recency so hot hosts survive eviction rounds.
    hostnameCache.delete(url)
    hostnameCache.set(url, hit)
    return hit
  }
  let result: string
  try {
    result = new URL(url).hostname.replace(/^www\./, '')
  } catch {
    result = url
  }
  hostnameCache.set(url, result)
  while (hostnameCache.size > HOSTNAME_CACHE_LIMIT) {
    const oldest = hostnameCache.keys().next().value
    if (oldest === undefined) break
    hostnameCache.delete(oldest)
  }
  return result
}
