// CRIT-057 — plain error copy + source audit: no raw adapter/storage
// error interpolation in hooks or apps outside userFacingError().
// @ts-ignore — bun:test types not in registry, runtime provides it
import { describe, expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { userFacingError } from '../fallbackReason'

function listTsFiles(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name !== '__tests__') out.push(...listTsFiles(full))
    } else if (/\.tsx?$/.test(entry.name)) {
      out.push(full)
    }
  }
  return out
}

describe('CRIT-057 — userFacingError + raw error interpolation audit', () => {
  test('maps DOMException quota text to plain copy', () => {
    expect(userFacingError("Failed to execute 'setItem' on 'Storage': exceeded the quota")).toContain('storage is full')
    expect(userFacingError('QuotaExceededError')).toContain('storage is full')
  })

  test('hooks and apps do not interpolate raw error/message outside userFacingError', () => {
    const roots = [
      new URL('../../../application/hooks', import.meta.url).pathname,
      new URL('../../../presentation/apps', import.meta.url).pathname,
    ]
    const offenders: string[] = []
    for (const root of roots) {
      for (const file of listTsFiles(root)) {
        const lines = readFileSync(file, 'utf8').split('\n')
        lines.forEach((line, i) => {
          // Match `${...error...}` or `${...message...}` inside template literals
          const matches = line.matchAll(/\$\{([^}]+)\}/g)
          for (const m of matches) {
            const expr = m[1] ?? ''
            // Allow Web Speech error code (`e.error` -> `'network' | 'audio-capture'`)
            if (file.endsWith('useSpeechRecognizer.ts') && expr.trim() === 'e.error') continue
            // Allow already-mapped importResult.error (mapped in useJournal before storing)
            if (expr.includes('importResult.error')) continue
            if (/\b(error|message)\b/i.test(expr) && !expr.includes('userFacingError(')) {
              offenders.push(`${file}:${i + 1}: ${line.trim()}`)
            }
          }
        })
      }
    }
    expect(offenders).toEqual([])
  })
})
