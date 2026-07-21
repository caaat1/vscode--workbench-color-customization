// Mines the bundled git extension's own declaratively-contributed colors —
// a separate mechanism from the core registerColor() calls every other
// mining script here reads (see contributes.colors in the extension's own
// package.json, with descriptions as %nlsKey% placeholders resolved via
// that extension's own package.nls.json, not the core nls.messages.json).
// This schema has no needsTransparency or deprecationMessage field support
// at all. Output shape matches mine-registry-keys.mjs's, so both feed the
// same merge-registry-entries.mjs.
//
// Usage: node scripts/mine-git-extension-colors.mjs

import { readFileSync } from 'node:fs'
import path from 'node:path'

import { findVscodeInstallFiles } from './vscodeInstall.mjs'

const { gitPackagePath } = findVscodeInstallFiles()
const pkg = JSON.parse(readFileSync(gitPackagePath, 'utf8'))
const nlsPath = path.join(path.dirname(gitPackagePath), 'package.nls.json')
const nls = JSON.parse(readFileSync(nlsPath, 'utf8'))

const results = {}
for (const color of pkg.contributes.colors ?? []) {
  const nlsKeyMatch = color.description?.match(/^%(.+)%$/)
  const description = nlsKeyMatch ? nls[nlsKeyMatch[1]] : color.description
  results[color.id] = { description }
}

console.log(JSON.stringify(results, null, 2))
