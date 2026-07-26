// Validates media/colorRegistry.json's *shape* against
// media/colorRegistry.schema.json — catches a broken hand-edit (wrong
// type, missing `name`, an unknown field) before it ships, independent of
// tool/verify-registry.mjs's job of checking the *content* is still
// accurate against a real, installed VS Code.
//
// Also checks one invariant a plain JSON Schema can't express: no branch
// may contain two leaves with the same `name` (that would silently shadow
// one of the two full settings keys).
//
// Usage: node tool/validate-registry-schema.mjs
// Exit code 1 on any schema violation or duplicate leaf name, 0 if clean.

import { readFileSync } from 'node:fs'

import Ajv from 'ajv'

const REGISTRY_PATH = new URL('../media/colorRegistry.json', import.meta.url)
const SCHEMA_PATH = new URL(
  '../media/colorRegistry.schema.json',
  import.meta.url
)

const schema = JSON.parse(readFileSync(SCHEMA_PATH, 'utf8'))
const registry = JSON.parse(readFileSync(REGISTRY_PATH, 'utf8'))

const ajv = new Ajv({ allErrors: true })
const validate = ajv.compile(schema)
const isValid = validate(registry)

const errors = []
if (!isValid) {
  for (const error of validate.errors ?? []) {
    errors.push(`${error.instancePath || '(root)'} ${error.message ?? ''}`)
  }
}

for (const [branch, leaves] of Object.entries(registry)) {
  if (!Array.isArray(leaves)) {
    continue
  }
  const seen = new Set()
  for (const leaf of leaves) {
    const name = leaf?.name
    if (typeof name !== 'string') {
      continue
    }
    if (seen.has(name)) {
      errors.push(`/${branch}: duplicate leaf name "${name}"`)
    }
    seen.add(name)
  }
}

if (errors.length > 0) {
  console.log(`colorRegistry.json schema violations (${errors.length}):`)
  for (const error of errors) {
    console.log(`  - ${error}`)
  }
  process.exit(1)
}

console.log('colorRegistry.json matches its schema.')
