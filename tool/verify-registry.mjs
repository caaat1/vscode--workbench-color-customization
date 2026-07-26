// Checks media/colorRegistry.json against an installed VS Code's real,
// canonical list of color ids in BOTH directions: any registry entry that
// isn't a real VS Code color anymore (drift/typo/stale), and any real VS
// Code color the registry doesn't know about yet (a gap the probe file's
// manual IntelliSense-typing test can miss if a letter never gets tried).
// Also re-mines needsTransparency and deprecationMessage for every key
// found through the core mechanism and diffs each against what's stored —
// the completeness check above only confirms a key exists, not that its
// metadata is still right.
//
// Every VS Code color is registered through one of exactly three known
// mechanisms:
//   1. Core registerColor() calls: ie("id", defaults, description,
//      transparencyArg?, deprecationArg?) (ie is this bundle's minified
//      alias for registerColor(), current as of the VS Code build last
//      checked against — re-derive it, don't assume it's stable across
//      versions, if canonicalIds.size comes back suspiciously low).
//   2. The bundled git extension's own package.json contributes.colors —
//      a separate, declarative mechanism with no needsTransparency or
//      deprecationMessage support at all.
//   3. The 16 terminal.ansi* colors, registered through a data-table loop
//      (`for (let s in wUt) ie(s, ...)`) rather than individual
//      literal-string ie("terminal.ansi...", calls, so they never match
//      pattern 1 and are hardcoded here instead.
//
// Usage: node tool/verify-registry.mjs
// Exit code 1 if any drift is found (missing/stale ids, or a
// needsTransparency/deprecationMessage mismatch), 0 if the registry is
// exactly complete and exactly correct.

import { readFileSync, writeFileSync } from 'node:fs'

import { findVscodeInstallFiles } from './vscodeInstall.mjs'

// Walks forward from the opening '(' of ie(...) and returns the raw
// top-level comma-separated argument strings, respecting nested (), {}, []
// and string literals so commas inside e.g. an object-literal default
// don't get mistaken for argument separators. Same logic as
// mine-registry-keys.mjs/mine-default-alpha.mjs — kept as its own copy
// here rather than a shared import, matching this project's existing
// one-file-per-script convention.
function splitCallArgs(text, openParenIndex) {
  let depth = 0
  let i = openParenIndex + 1
  let argStart = openParenIndex + 1
  const args = []
  let inString = null
  for (; i < text.length; i++) {
    const ch = text[i]
    if (inString) {
      if (ch === '\\') {
        i++
      } else if (ch === inString) {
        inString = null
      }
      continue
    }
    if (ch === '"' || ch === "'") {
      inString = ch
      continue
    }
    if (ch === '(' || ch === '{' || ch === '[') {
      depth++
    } else if (ch === ')' || ch === '}' || ch === ']') {
      if (ch === ')' && depth === 0) {
        args.push(text.slice(argStart, i))
        return args
      }
      depth--
    } else if (ch === ',' && depth === 0) {
      args.push(text.slice(argStart, i))
      argStart = i + 1
    }
  }
  throw new Error(`Unbalanced call at index ${openParenIndex}`)
}

function argsForKey(bundle, key) {
  const marker = `ie("${key}",`
  const idx = bundle.indexOf(marker)
  if (idx === -1) {
    return undefined
  }
  const openParen = idx + 'ie'.length
  return splitCallArgs(bundle, openParen)
}

function minedNeedsTransparency(bundle, key) {
  const args = argsForKey(bundle, key)
  return args === undefined ? undefined : args[3]?.trim() === '!0'
}

// Resolves a raw argument string to the real string it represents: either
// an NLS-index call (d(NUM,null), the vast majority) or a bare string
// literal ("...", seen for a couple of keys — see the registry-mining
// skill's gotchas). Same resolution mine-registry-keys.mjs uses.
function resolveStringArg(nls, arg) {
  const nlsMatch = arg?.match(/^d\((\d+),null\)$/)
  if (nlsMatch) {
    return nls[Number(nlsMatch[1])]
  }
  const literalMatch = arg?.match(/^"(.*)"$/)
  return literalMatch ? literalMatch[1] : undefined
}

function minedDeprecationMessage(bundle, nls, key) {
  const args = argsForKey(bundle, key)
  return args === undefined ? undefined : resolveStringArg(nls, args[4]?.trim())
}

const REGISTRY_PATH = new URL('../media/colorRegistry.json', import.meta.url)
const META_PATH = new URL('../media/colorRegistry.meta.json', import.meta.url)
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

const { bundlePath, nlsPath, gitPackagePath } = findVscodeInstallFiles()
const bundle = readFileSync(bundlePath, 'utf8')
const nls = JSON.parse(readFileSync(nlsPath, 'utf8'))
const gitPkg = JSON.parse(readFileSync(gitPackagePath, 'utf8'))

const coreIds = new Set()
const coreIdPattern = /ie\("([a-zA-Z][a-zA-Z0-9.]*)"/g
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
const registryNeedsTransparency = new Map()
const registryDeprecationMessage = new Map()
for (const [branch, leaves] of Object.entries(registry)) {
  for (const leaf of leaves) {
    const fullKey =
      branch === BASE_BRANCH ? leaf.name : `${branch}.${leaf.name}`
    registryIds.add(fullKey)
    registryNeedsTransparency.set(fullKey, leaf.needsTransparency === true)
    registryDeprecationMessage.set(fullKey, leaf.deprecationMessage)
  }
}

const stale = [...registryIds].filter((id) => !canonicalIds.has(id)).sort()
const missing = [...canonicalIds].filter((id) => !registryIds.has(id)).sort()

// Only keys registered through the core mechanism carry a real
// needsTransparency/deprecationMessage to re-check — git-extension and
// ansi keys never support either at all (see header), so there's nothing
// to diff for them.
const coreRegistryIds = [...registryIds].filter((id) => coreIds.has(id))

const transparencyMismatches = coreRegistryIds
  .map((id) => ({
    id,
    stored: registryNeedsTransparency.get(id) ?? false,
    mined: minedNeedsTransparency(bundle, id),
  }))
  .filter(({ stored, mined }) => stored !== mined)
  .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))

const deprecationMismatches = coreRegistryIds
  .map((id) => ({
    id,
    stored: registryDeprecationMessage.get(id),
    mined: minedDeprecationMessage(bundle, nls, id),
  }))
  .filter(({ stored, mined }) => stored !== mined)
  .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))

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
if (transparencyMismatches.length > 0) {
  console.log(
    `\nneedsTransparency mismatches (${transparencyMismatches.length}):`
  )
  for (const { id, stored, mined } of transparencyMismatches) {
    console.log(`  - ${id}: stored=${stored} mined=${mined}`)
  }
}
if (deprecationMismatches.length > 0) {
  console.log(
    `\ndeprecationMessage mismatches (${deprecationMismatches.length}):`
  )
  for (const { id, stored, mined } of deprecationMismatches) {
    console.log(`  - ${id}:`)
    console.log(`      stored: ${stored === undefined ? '(none)' : stored}`)
    console.log(`      mined:  ${mined === undefined ? '(none)' : mined}`)
  }
}
if (
  stale.length === 0 &&
  missing.length === 0 &&
  transparencyMismatches.length === 0 &&
  deprecationMismatches.length === 0
) {
  console.log('\nRegistry is exactly complete and exactly correct.')
  // media/colorRegistry.meta.json ships with the extension so the About
  // message can tell the end-user how fresh the bundled color-id list is.
  // Only stamped on a fully clean pass — leaving it untouched otherwise
  // means it always reflects the last *confirmed* date, never a run known
  // to have drift.
  writeFileSync(
    META_PATH,
    `${JSON.stringify({ lastVerified: new Date().toISOString().slice(0, 10) }, null, 2)}\n`
  )
  process.exit(0)
}
process.exit(1)
