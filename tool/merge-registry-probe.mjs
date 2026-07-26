// Usage: node tool/merge-registry-probe.mjs
// Recombines every color/registry/probe/<letter>/.vscode/settings.json shard back
// into the single-object view the probe used to be, and prints it to
// stdout — handy for eyeballing the whole thing at once, or piping into
// another tool that still expects one combined document. Purely a read-side
// convenience: it doesn't write anything, so it can never drift the shards
// themselves out of sync (that's tool/sync-registry-probe.js's job).
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.join(dirname, '..')
const probeRootDir = path.join(rootDir, 'color', 'registry', 'probe')
const SINGLE_LETTER = /^[a-z]$/

const REGENERATED_DATE = /Last regenerated: (\d{4}-\d{2}-\d{2})/

const merged = {}
const regeneratedDates = new Set()
if (existsSync(probeRootDir)) {
  const letters = readdirSync(probeRootDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && SINGLE_LETTER.test(entry.name))
    .map((entry) => entry.name)
    .sort()
  for (const letter of letters) {
    const shardPath = path.join(
      probeRootDir,
      letter,
      '.vscode',
      'settings.json'
    )
    if (!existsSync(shardPath)) {
      continue
    }
    const raw = readFileSync(shardPath, 'utf8')
    const dateMatch = REGENERATED_DATE.exec(raw)
    if (dateMatch) {
      regeneratedDates.add(dateMatch[1])
    }
    // Strip `//` comments before parsing — see tool/sync-registry-probe.js
    // for why that's safe here.
    const withoutComments = raw.replaceAll(/\/\/.*$/gm, '')
    const parsed = JSON.parse(withoutComments)
    Object.assign(merged, parsed['workbench.colorCustomizations'] ?? {})
  }
}

console.log(
  JSON.stringify({ 'workbench.colorCustomizations': merged }, null, 2)
)

// Goes to stderr, not stdout, so stdout stays strict parseable JSON for
// callers like the registry-mining skill's JSON.parse(execSync(...)).
if (regeneratedDates.size === 1) {
  console.error(
    `Merged from shards last regenerated: ${[...regeneratedDates][0]}`
  )
} else if (regeneratedDates.size > 1) {
  console.error(
    `Warning: shards disagree on regeneration date (${[...regeneratedDates].sort().join(', ')}) — run npm run probe:sync to resync them.`
  )
}
