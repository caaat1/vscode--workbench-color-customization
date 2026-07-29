import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.join(dirname, '..')
const registryPath = path.join(rootDir, 'color', 'registry.json')
const registryDir = path.join(rootDir, 'color', 'registry')
const probeRootDir = path.join(registryDir, 'probe')
// A sibling of probe/, not nested inside it — folders array entries below
// are each prefixed "probe/" to match.
const workspacePath = path.join(registryDir, 'probe.code-workspace')

const PLACEHOLDER = '#ff00ffff'
// Mirrors colorData/branch.ts's BASE_BRANCH: a handful of real color IDs
// have no branch at all (contrastBorder, focusBorder, foreground, ...) and
// are grouped under this reserved key rather than each getting its own
// one-leaf top-level branch — so its "leaves" ARE the full settings keys,
// with no "(base)." prefix.
const BASE_BRANCH = '(base)'
// Guards every color/registry/probe/ directory scan below, so anything living
// alongside the letter shards (e.g. a hand-kept backup copy) is never
// mistaken for one and touched.
const SINGLE_LETTER = /^[a-z]$/
// Every real VS Code color id is a plain identifier (camelCase, dotted
// branches) starting with a lowercase letter, so this alphabet is
// exhaustive — no digit or symbol ever needs its own shard. All 26 get a
// shard even when currently empty: that's what lets a brand-new color id
// starting with a previously-uncovered letter get real IntelliSense
// completion the moment it's typed, in a file that already exists and is
// already a workspace root, rather than waiting on a script run first.
const ALL_LETTERS = 'abcdefghijklmnopqrstuvwxyz'.split('')

function shardSettingsPath(letter) {
  return path.join(probeRootDir, letter, '.vscode', 'settings.json')
}

// Every existing shard, wherever it lives, is fair game for pending-key
// detection — a key hand-typed under the wrong letter by mistake still
// counts, and gets re-filed under its correct letter below.
function readExistingShardKeys() {
  const keys = new Set()
  if (!existsSync(probeRootDir)) {
    return keys
  }
  for (const entry of readdirSync(probeRootDir, { withFileTypes: true })) {
    if (!entry.isDirectory() || !SINGLE_LETTER.test(entry.name)) {
      continue
    }
    const shardPath = shardSettingsPath(entry.name)
    if (!existsSync(shardPath)) {
      continue
    }
    // Strip `//` comments before parsing — safe here since keys/hex values
    // never contain that substring, and this file is only ever produced by
    // this script or hand-edited additions of the same key/value shape.
    const withoutComments = readFileSync(shardPath, 'utf8').replaceAll(
      /\/\/.*$/gm,
      ''
    )
    const parsed = JSON.parse(withoutComments)
    for (const key of Object.keys(
      parsed['workbench.colorCustomizations'] ?? {}
    )) {
      keys.add(key)
    }
  }
  return keys
}

const registry = JSON.parse(readFileSync(registryPath, 'utf8'))
const knownKeys = new Set()
for (const [branch, leaves] of Object.entries(registry)) {
  for (const leaf of leaves) {
    knownKeys.add(branch === BASE_BRANCH ? leaf.name : `${branch}.${leaf.name}`)
  }
}

const previousKeys = readExistingShardKeys()
const pendingKeys = [...previousKeys]
  .filter((key) => !knownKeys.has(key))
  .sort()

const keysByLetter = new Map(
  ALL_LETTERS.map((letter) => [letter, { known: [], pending: [] }])
)
for (const key of [...knownKeys, ...pendingKeys]) {
  const letter = key[0].toLowerCase()
  if (!keysByLetter.has(letter)) {
    keysByLetter.set(letter, { known: [], pending: [] })
  }
  keysByLetter.get(letter)[knownKeys.has(key) ? 'known' : 'pending'].push(key)
}

const regeneratedDate = new Date().toISOString().slice(0, 10)

function shardHeader(letter, isEmpty) {
  const emptyNote = isEmpty
    ? `
  //
  // Currently empty — no VS Code color id starting with "${letter}" exists
  // yet. Left in place (not pruned) specifically so this letter already has
  // a real workspace root the moment one is introduced: open this file and
  // start typing inside the object below to get real IntelliSense
  // completion immediately, no script run needed first.`
    : ''
  return `{
  // Registry-completeness probe shard for keys starting with "${letter}" — one
  // slice of the split color/registry/probe workspace (see
  // color/registry/probe.code-workspace to open every letter together with
  // schema completion). Not real
  // configuration — do not hand-edit the known block; this file is
  // regenerated automatically by tool/sync-registry-probe.js (wired into
  // pre-commit via lint-staged, see package.json) whenever
  // color/registry.json changes. Real completion suggestions you
  // hand-add here survive the next sync as a "Pending" section — wherever
  // you add them, they're re-filed under their correct letter's shard next
  // sync — until they're folded into the registry for real. Prefer
  // \`npm run registry:verify\` for a systematic completeness check instead
  // of manual browsing.${emptyNote}
  //
  // Last regenerated: ${regeneratedDate}`
}

function shardContent(letter, { known, pending }) {
  const isEmpty = known.length === 0 && pending.length === 0
  if (isEmpty) {
    return `${shardHeader(letter, true)}
  "workbench.colorCustomizations": {}
}
`
  }
  const pendingSection =
    pending.length === 0
      ? ''
      : `    // Pending — hand-completed but not yet folded into registry.json:\n${pending
          .sort()
          .map((key) => `    "${key}": "${PLACEHOLDER}",`)
          .join('\n')}\n\n`
  const knownSection = known
    .sort()
    .map((key) => `    "${key}": "${PLACEHOLDER}"`)
    .join(',\n')
  return `${shardHeader(letter, false)}
  "workbench.colorCustomizations": {
${pendingSection}${knownSection}
  }
}
`
}

const neededLetters = [...keysByLetter.keys()].sort()

for (const letter of neededLetters) {
  const shardDir = path.dirname(shardSettingsPath(letter))
  mkdirSync(shardDir, { recursive: true })
  writeFileSync(
    shardSettingsPath(letter),
    shardContent(letter, keysByLetter.get(letter))
  )
}

const workspaceContent = `{
  // Multi-root workspace so every letter shard under color/registry/probe/ opens
  // as its own workspace root — that's what gets each shard's settings.json
  // real schema completion/hover (VS Code only recognizes .vscode/settings.json
  // for a workspace *root*, not one nested deeper). Regenerated automatically
  // alongside the shards by tool/sync-registry-probe.js. Lives one level up
  // from probe/ itself (a sibling, not nested inside it) — every path below
  // is relative to *this* file's own location, hence the "probe/" prefix.
  "folders": [
${neededLetters.map((letter) => `    { "path": "probe/${letter}" }`).join(',\n')}
  ]
}
`
writeFileSync(workspacePath, workspaceContent)

if (pendingKeys.length > 0) {
  console.warn(
    `sync-registry-probe: ${pendingKeys.length} key(s) across color/registry/probe/ shards aren't in registry.json yet — review and fold them in:\n${pendingKeys
      .map((key) => `  - ${key}`)
      .join('\n')}`
  )
}
