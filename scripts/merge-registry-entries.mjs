// Merges mined key metadata into media/colorRegistry.json: preserves every
// pre-existing branch's position untouched, merges new leaves into
// existing branches in place (re-sorted), and splices brand-new branches
// into their correct ASCII position among their immediate neighbors. Never
// globally re-sorts branch order — a handful of pre-existing branches
// deliberately sit out of strict ASCII order (see CLAUDE.md) and this must
// not disturb them.
//
// Usage: node scripts/merge-registry-entries.mjs <mined-results.json>
//   <mined-results.json>: { "full.dotted.key": { description, needsTransparency?, deprecationMessage?, defaultAlpha? }, ... }
//   — the output shape mine-registry-keys.mjs, mine-default-alpha.mjs, and
//   mine-git-extension-colors.mjs all share. Merge their outputs for the
//   same key set by hand first if a batch needs more than one of them.
//   Entries with an "error" field (e.g. a NOT FOUND key that turned out to
//   be registered through a different mechanism — see verify-registry.mjs's
//   header for the three known ones) are skipped with a warning rather than
//   merged; resolve those by hand before re-running.
//
// Review the mined JSON before running this — the merge itself is purely
// mechanical, but the data it merges in isn't always right straight out of
// the bundle (an upstream VS Code doc bug can produce a real but wrong
// description; an empty description is worth omitting rather than storing
// as "" — this script already does that, see the `if (meta.description)`
// check below, deliberately not `!== undefined`).

import { readFileSync, writeFileSync } from 'node:fs'

const REGISTRY_PATH = new URL('../media/colorRegistry.json', import.meta.url)
const minedPath = process.argv[2]
if (!minedPath) {
  console.error(
    'Usage: node scripts/merge-registry-entries.mjs <mined-results.json>'
  )
  process.exit(1)
}

const registry = JSON.parse(readFileSync(REGISTRY_PATH, 'utf8'))
const mined = JSON.parse(readFileSync(minedPath, 'utf8'))

function branchOf(key) {
  const dotIndex = key.indexOf('.')
  return dotIndex === -1 ? '(base)' : key.slice(0, dotIndex)
}
function leafNameOf(key) {
  const dotIndex = key.indexOf('.')
  return dotIndex === -1 ? key : key.slice(dotIndex + 1)
}

const addedByBranch = new Map()
for (const [key, meta] of Object.entries(mined)) {
  if (meta.error) {
    console.warn(`Skipping ${key}: ${meta.error} (resolve by hand first)`)
    continue
  }
  const branch = branchOf(key)
  const name = leafNameOf(key)
  const leaf = {}
  if (meta.defaultAlpha !== undefined) {
    leaf.defaultAlpha = meta.defaultAlpha
  }
  if (meta.deprecationMessage !== undefined) {
    leaf.deprecationMessage = meta.deprecationMessage
  }
  if (meta.description) {
    leaf.description = meta.description.trim()
  }
  leaf.name = name
  if (meta.needsTransparency === true) {
    leaf.needsTransparency = true
  }
  if (!addedByBranch.has(branch)) {
    addedByBranch.set(branch, [])
  }
  addedByBranch.get(branch).push(leaf)
}

const branchOrder = Object.keys(registry)
for (const [branch, newLeaves] of addedByBranch) {
  const existing = registry[branch]
  const sortedNew = newLeaves.sort((a, b) =>
    a.name < b.name ? -1 : a.name > b.name ? 1 : 0
  )
  if (existing === undefined) {
    registry[branch] = sortedNew
    let insertAt = branchOrder.findIndex((b) => b > branch)
    if (insertAt === -1) {
      insertAt = branchOrder.length
    }
    branchOrder.splice(insertAt, 0, branch)
    continue
  }
  registry[branch] = [...existing, ...sortedNew].sort((a, b) =>
    a.name < b.name ? -1 : a.name > b.name ? 1 : 0
  )
}

const FIELD_ORDER = [
  'defaultAlpha',
  'deprecationMessage',
  'description',
  'name',
  'needsTransparency',
]
for (const leaves of Object.values(registry)) {
  for (let i = 0; i < leaves.length; i++) {
    const leaf = leaves[i]
    const reordered = {}
    for (const field of FIELD_ORDER) {
      if (leaf[field] !== undefined) {
        reordered[field] = leaf[field]
      }
    }
    leaves[i] = reordered
  }
}

const output = {}
for (const branch of branchOrder) {
  output[branch] = registry[branch]
}

writeFileSync(REGISTRY_PATH, `${JSON.stringify(output, null, 2)}\n`)

console.log('Branches touched:', [...addedByBranch.keys()].sort().join(', '))
console.log(
  'Total leaves added:',
  [...addedByBranch.values()].reduce(
    (total, leaves) => total + leaves.length,
    0
  )
)
console.log('Total branches now:', branchOrder.length)
