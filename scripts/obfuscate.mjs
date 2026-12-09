// Build-time obfuscation for the Vercel deploy.
// `bun run build` = vite build (minified, no source maps) + this script,
// which rewrites dist/assets/*.js into obfuscated form.
//
// Honest scope: this only deters casual copying. Code that runs in the
// browser can always be read via DevTools, and the GitHub repo is the
// real exposure — keep the repo private if the source matters.
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import JavaScriptObfuscator from 'javascript-obfuscator'

const assetsDir = new URL('../dist/assets/', import.meta.url).pathname
const files = (await readdir(assetsDir)).filter((f) => f.endsWith('.js'))

for (const file of files) {
  const path = join(assetsDir, file)
  const code = await readFile(path, 'utf8')
  const result = JavaScriptObfuscator.obfuscate(code, {
    compact: true,
    stringArray: true,
    stringArrayThreshold: 0.75,
    rotateStringArray: true,
    identifierNamesGenerator: 'hexadecimal',
    // keep these off: they can break React internals or slow the bundle
    // for no real protection gain.
    controlFlowFlattening: false,
    deadCodeInjection: false,
    numbersToExpressions: false,
    selfDefending: false,
    debugProtection: false,
  })
  await writeFile(path, result.getObfuscatedCode())
  console.log(`obfuscated ${file} (${(result.getObfuscatedCode().length / 1024).toFixed(0)} kB)`)
}
