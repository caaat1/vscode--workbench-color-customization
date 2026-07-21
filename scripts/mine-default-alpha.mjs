// Mines each needsTransparency leaf's real shipped default alpha byte (2
// hex digits) from its own registerColor() defaults argument, where that's
// a literal hex (or a one-hop alias to another color's literal hex) rather
// than a runtime color-transform call (li(...), Imi(...), etc.) — those
// aren't statically resolvable, and are the majority case; leaving
// defaultAlpha unset for those is correct, not a gap. See
// media/colorRegistry.json's LeafMeta.defaultAlpha doc comment.
//
// Usage: node scripts/mine-default-alpha.mjs <keys-file>
//   <keys-file>: one full dotted key per line. Reads from stdin if omitted.

import { readFileSync } from 'node:fs'

import { findVscodeInstallFiles } from './vscodeInstall.mjs'

const { bundlePath } = findVscodeInstallFiles()
const bundle = readFileSync(bundlePath, 'utf8')

const keysFile = process.argv[2]
const keysText = keysFile
  ? readFileSync(keysFile, 'utf8')
  : readFileSync(0, 'utf8')
const keys = keysText
  .split('\n')
  .map((line) => line.trim())
  .filter(Boolean)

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

// Finds identifier=oe(...) and returns its defaults arg (arg[1]), for
// following one hop of alias reference (a color registered as "same
// default as color X"). openParen must land on marker's own trailing '(',
// i.e. marker.length - 1 past idx — not marker.length itself, which lands
// one character short of the paren (on the 'o' of "oe") and silently
// breaks every lookup through this path without erroring.
function findDefaultsArgForIdentifier(identifier) {
  const marker = `${identifier}=oe(`
  const idx = bundle.indexOf(marker)
  if (idx === -1) {
    return undefined
  }
  const openParen = idx + marker.length - 1
  const args = splitCallArgs(bundle, openParen)
  return args[1]?.trim()
}

function extractAlphaFromDefaultsArg(defaultsArg, depth = 0) {
  if (defaultsArg === undefined || depth > 3) {
    return undefined
  }
  const trimmed = defaultsArg.trim()
  const bareStringMatch = trimmed.match(/^"#([0-9a-fA-F]{8})"$/)
  if (bareStringMatch) {
    return bareStringMatch[1].slice(6, 8).toLowerCase()
  }
  if (trimmed.startsWith('{')) {
    // Prefer dark (VS Code's own primary reference theme), then light,
    // then either high-contrast variant.
    for (const themeKey of ['dark', 'light', 'hcDark', 'hcLight']) {
      const themeMatch = trimmed.match(
        new RegExp(`${themeKey}:"#([0-9a-fA-F]{8})"`)
      )
      if (themeMatch) {
        return themeMatch[1].slice(6, 8).toLowerCase()
      }
    }
    return undefined
  }
  // A bare identifier (e.g. "cTe") is an alias to another color's already-
  // registered default — follow it one hop.
  if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(trimmed)) {
    return extractAlphaFromDefaultsArg(
      findDefaultsArgForIdentifier(trimmed),
      depth + 1
    )
  }
  return undefined
}

const results = {}
for (const key of keys) {
  const marker = `oe("${key}",`
  const idx = bundle.indexOf(marker)
  if (idx === -1) {
    results[key] = { error: 'NOT FOUND' }
    continue
  }
  const openParen = idx + 'oe'.length
  const args = splitCallArgs(bundle, openParen)
  const defaultsArg = args[1]?.trim()
  const defaultAlpha = extractAlphaFromDefaultsArg(defaultsArg)
  results[key] = defaultAlpha === undefined ? {} : { defaultAlpha }
}

console.log(JSON.stringify(results, null, 2))
