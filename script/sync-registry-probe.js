import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.join(dirname, '..')
const registryPath = path.join(rootDir, 'media', 'colorRegistry.json')
const probeDir = path.join(rootDir, '-registry-probe', '.vscode')
const probePath = path.join(probeDir, 'settings.json')

const PLACEHOLDER = '#ff00ffff'
// Mirrors colorData/branches.ts's BASE_BRANCH: a handful of real color IDs
// have no branch at all (contrastBorder, focusBorder, foreground, ...) and
// are grouped under this reserved key rather than each getting its own
// one-leaf top-level branch — so its "leaves" ARE the full settings keys,
// with no "(base)." prefix.
const BASE_BRANCH = '(base)'

const registry = JSON.parse(readFileSync(registryPath, 'utf8'))
const knownKeys = new Set()
for (const [branch, leaves] of Object.entries(registry)) {
  for (const leaf of leaves) {
    knownKeys.add(branch === BASE_BRANCH ? leaf.name : `${branch}.${leaf.name}`)
  }
}

let pendingKeys = []
if (existsSync(probePath)) {
  // Strip `//` comments before parsing — safe here since keys/hex values
  // never contain that substring, and this file is only ever produced by
  // this script or hand-edited additions of the same key/value shape.
  const withoutComments = readFileSync(probePath, 'utf8').replaceAll(
    /\/\/.*$/gm,
    ''
  )
  const previous = JSON.parse(withoutComments)
  const previousKeys = Object.keys(
    previous['workbench.colorCustomizations'] ?? {}
  )
  pendingKeys = previousKeys.filter((key) => !knownKeys.has(key)).sort()
}

const sortedKnownKeys = [...knownKeys].sort()

const pendingSection =
  pendingKeys.length === 0
    ? ''
    : `    // Pending — hand-completed but not yet folded into colorRegistry.json:\n${pendingKeys
        .map((key) => `    "${key}": "${PLACEHOLDER}",`)
        .join('\n')}\n\n`

const knownSection = sortedKnownKeys
  .map((key) => `    "${key}": "${PLACEHOLDER}"`)
  .join(',\n')

const content = `{
  // Completeness probe for ../../media/colorRegistry.json.
  // Every key below is a leaf this repo's registry currently knows about, stubbed
  // to the same obviously-fake placeholder color. Not real configuration — do not
  // hand-edit the known block; this file is regenerated automatically by
  // script/sync-registry-probe.js (wired into pre-commit via lint-staged, see
  // package.json) whenever media/colorRegistry.json changes. Real completion
  // suggestions you hand-add above/among the known block survive the next sync
  // as a "Pending" section until they're folded into the registry for real.
  // Prefer \`npm run registry:verify\` for a systematic check — it mines the
  // installed VS Code bundle directly and reports both directions (stale
  // entries here that aren't real ids, and real ids missing from the
  // registry) without needing this file open at all. This probe file is
  // still handy for manual spot-checks: opened as a real workspace root (see
  // below), hovering a key shows VS Code's own tooltip for it, and typing a
  // prefix surfaces completion suggestions not already in the known block.
  //
  // This folder only gets schema completion if it's opened as an actual workspace
  // root — either "File > Add Folder to Workspace..." on -registry-probe/ (making
  // this a multi-root workspace alongside the main project), or opened standalone
  // in its own window. Sitting nested under the main repo's already-open root does
  // NOT get it; VS Code doesn't recurse into subfolders looking for more of these.
  "workbench.colorCustomizations": {
${pendingSection}${knownSection}
  }
}
`

mkdirSync(probeDir, { recursive: true })
writeFileSync(probePath, content)

if (pendingKeys.length > 0) {
  console.warn(
    `sync-registry-probe: ${pendingKeys.length} key(s) in -registry-probe/.vscode/settings.json aren't in colorRegistry.json yet — review and fold them in:\n${pendingKeys
      .map((key) => `  - ${key}`)
      .join('\n')}`
  )
}
