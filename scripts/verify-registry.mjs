// Checks media/colorRegistry.json against an installed VS Code's real,
// canonical list of color ids in BOTH directions: any registry entry that
// isn't a real VS Code color anymore (drift/typo/stale), and any real VS
// Code color the registry doesn't know about yet (a gap the probe file's
// manual IntelliSense-typing test can miss if a letter never gets tried).
//
// Every VS Code color is registered through one of exactly three known
// mechanisms:
//   1. Core registerColor() calls: oe("id", defaults, description, ...)
//      (oe is this bundle's minified alias for registerColor()).
//   2. The bundled git extension's own package.json contributes.colors —
//      a separate, declarative mechanism with no needsTransparency or
//      deprecationMessage support at all.
//   3. The 16 terminal.ansi* colors, registered through a data-table loop
//      (`for (let s in eHt) oe(s, ...)`) rather than individual
//      literal-string oe("terminal.ansi...", calls, so they never match
//      pattern 1 and are hardcoded here instead.
//
// Usage: node scripts/verify-registry.mjs
// Exit code 1 if any drift is found in either direction, 0 if the registry
// is exactly complete and exactly correct.

import { readFileSync } from 'node:fs'

import { findVscodeInstallFiles } from './vscodeInstall.mjs'

const REGISTRY_PATH = new URL('../media/colorRegistry.json', import.meta.url)
const BASE_BRANCH = '(base)'

const ANSI_NAMES = [
  'Black',
  'Red',
  'Green',
  'Yellow',
  'Blue',
  'Magenta',
  'Cyan',
  'White',
  'BrightBlack',
  'BrightRed',
  'BrightGreen',
  'BrightYellow',
  'BrightBlue',
  'BrightMagenta',
  'BrightCyan',
  'BrightWhite',
]

const { bundlePath, gitPackagePath } = findVscodeInstallFiles()
const bundle = readFileSync(bundlePath, 'utf8')
const gitPkg = JSON.parse(readFileSync(gitPackagePath, 'utf8'))

const coreIds = new Set()
const coreIdPattern = /oe\("([a-zA-Z][a-zA-Z0-9.]*)"/g
let match = coreIdPattern.exec(bundle)
while (match !== null) {
  coreIds.add(match[1])
  match = coreIdPattern.exec(bundle)
}

const gitIds = (gitPkg.contributes.colors ?? []).map((color) => color.id)
const ansiIds = ANSI_NAMES.map((name) => `terminal.ansi${name}`)
const canonicalIds = new Set([...coreIds, ...gitIds, ...ansiIds])

const registry = JSON.parse(readFileSync(REGISTRY_PATH, 'utf8'))
const registryIds = new Set()
for (const [branch, leaves] of Object.entries(registry)) {
  for (const leaf of leaves) {
    registryIds.add(
      branch === BASE_BRANCH ? leaf.name : `${branch}.${leaf.name}`
    )
  }
}

const stale = [...registryIds].filter((id) => !canonicalIds.has(id)).sort()
const missing = [...canonicalIds].filter((id) => !registryIds.has(id)).sort()

console.log(`Canonical VS Code color ids found: ${canonicalIds.size}`)
console.log(`Registry entries: ${registryIds.size}`)

if (stale.length > 0) {
  console.log(
    `\nRegistry entries NOT a real VS Code color id (${stale.length}):`
  )
  for (const id of stale) {
    console.log(`  - ${id}`)
  }
}
if (missing.length > 0) {
  console.log(
    `\nReal VS Code color ids missing from the registry (${missing.length}):`
  )
  for (const id of missing) {
    console.log(`  - ${id}`)
  }
}
if (stale.length === 0 && missing.length === 0) {
  console.log('\nRegistry is exactly complete and exactly correct.')
  process.exit(0)
}
process.exit(1)
