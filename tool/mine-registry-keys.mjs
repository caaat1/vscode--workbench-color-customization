// Mines description / needsTransparency / deprecationMessage for a list of
// full workbench.colorCustomizations keys, straight from an installed VS
// Code's own bundled JS — there's no public API exposing VS Code's real
// ColorRegistry, so this is the only source of truth for what a color id
// actually means. Judgment still belongs to a human reviewer afterward:
// this only extracts what's literally in the bundle, it doesn't decide
// whether a result looks right. Review the output before feeding it to
// merge-registry-entries.mjs — this technique has already caught two real
// issues that needed a human call, not an automated fix: an upstream
// duplicate-description bug in mergeEditor.conflict.*.minimapOverViewRuler
// (VS Code's own two colors share one wrong localized string — preserve
// it, don't "fix" it) and an empty description on a deprecated alias
// (quickInput.list.focusBackground — worth omitting, not storing as "").
//
// Usage: node tool/mine-registry-keys.mjs <keys-file>
//   <keys-file>: one full dotted key per line. Reads from stdin if omitted.
//
// Most colors are registered via a direct
// ie("id", defaultsArg, descArg, transparencyArg?, deprecationArg?) call
// (ie is this bundle's minified alias for registerColor(), current as of
// the VS Code build last checked against — re-derive it, don't assume it's
// stable across versions, if this script starts reporting NOT FOUND en
// masse) — but not all:
// the git extension contributes 11 colors through its own package.json
// instead (see mine-git-extension-colors.mjs), and terminal.ansi* are
// registered through a data-table loop rather than individual
// literal-string calls, so this script correctly reports those 16 as NOT
// FOUND — that's expected, not a bug (see verify-registry.mjs's header for
// the full list of registration mechanisms).

import { readFileSync } from 'node:fs'

import { findVscodeInstallFiles } from './vscodeInstall.mjs'

const { bundlePath, nlsPath } = findVscodeInstallFiles()
const bundle = readFileSync(bundlePath, 'utf8')
const nls = JSON.parse(readFileSync(nlsPath, 'utf8'))

const keysFile = process.argv[2]
const keysText = keysFile
  ? readFileSync(keysFile, 'utf8')
  : readFileSync(0, 'utf8')
const keys = keysText
  .split('\n')
  .map((line) => line.trim())
  .filter(Boolean)

// Walks forward from the opening '(' of ie(...) and returns the raw
// top-level comma-separated argument strings, respecting nested (), {}, []
// and string literals so commas inside e.g. an object-literal default
// don't get mistaken for argument separators.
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

function resolveStringArg(arg) {
  const nlsMatch = arg?.match(/^d\((\d+),null\)$/)
  if (nlsMatch) {
    return nls[Number(nlsMatch[1])]
  }
  const literalMatch = arg?.match(/^"(.*)"$/)
  return literalMatch ? literalMatch[1] : undefined
}

const results = {}
for (const key of keys) {
  const marker = `ie("${key}",`
  const idx = bundle.indexOf(marker)
  if (idx === -1) {
    results[key] = { error: 'NOT FOUND' }
    continue
  }
  const openParen = idx + 'ie'.length
  const args = splitCallArgs(bundle, openParen)
  const description = resolveStringArg(args[2]?.trim())
  const transparencyArg = args[3]?.trim()
  const needsTransparency =
    transparencyArg === '!0'
      ? true
      : transparencyArg === '!1'
        ? false
        : undefined
  const deprecationMessage = resolveStringArg(args[4]?.trim())
  results[key] = { description, needsTransparency, deprecationMessage }
}

console.log(JSON.stringify(results, null, 2))
