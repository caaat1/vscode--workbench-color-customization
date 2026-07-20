import { splitHex } from './hex.js'
import type { ColorRegistry, LeafMeta } from './registry.js'

export interface LeafColor {
  key: string
  rgb: string
  alpha: string
  isSet: boolean
  needsTransparency: boolean
  deprecationMessage?: string
}

export interface BranchSummary {
  branch: string
  isSet: boolean
}

function branchOf(key: string): string {
  const dotIndex = key.indexOf('.')
  return dotIndex === -1 ? key : key.slice(0, dotIndex)
}

export function extractBranches(
  source: unknown,
  registry: ColorRegistry = {}
): BranchSummary[] {
  const record =
    typeof source === 'object' && source !== null
      ? (source as Record<string, unknown>)
      : {}
  const setBranches = new Set(
    Object.entries(record)
      .filter((pair): pair is [string, string] => typeof pair[1] === 'string')
      .map(([key]): string => branchOf(key))
  )
  const allBranches = new Set([
    ...Object.keys(record).map(branchOf),
    ...Object.keys(registry),
  ])
  return [...allBranches].sort().map((branch): BranchSummary => ({
    branch,
    isSet: setBranches.has(branch),
  }))
}

export function getBranchLeaves(
  source: unknown,
  branch: string,
  registryLeaves: LeafMeta[] = []
): LeafColor[] {
  const record =
    typeof source === 'object' && source !== null
      ? (source as Record<string, unknown>)
      : {}
  const prefix = `${branch}.`
  const setValues = new Map(
    Object.entries(record)
      .filter(
        (pair): pair is [string, string] =>
          pair[0].startsWith(prefix) && typeof pair[1] === 'string'
      )
      .map(([key, hex]): [string, string] => [key.slice(prefix.length), hex])
  )
  const metaByName = new Map(
    registryLeaves.map((leaf): [string, LeafMeta] => [leaf.name, leaf])
  )
  const allKeys = new Set([...setValues.keys(), ...metaByName.keys()])
  return [...allKeys].sort().map((key): LeafColor => {
    const hex = setValues.get(key)
    const meta = metaByName.get(key)
    const needsTransparency = meta?.needsTransparency ?? false
    // exactOptionalPropertyTypes forbids assigning `undefined` to an
    // optional field directly — spread it in only when it's really there.
    const deprecation =
      meta?.deprecationMessage === undefined
        ? {}
        : { deprecationMessage: meta.deprecationMessage }
    return hex === undefined
      ? {
          key,
          rgb: '',
          alpha: '',
          isSet: false,
          needsTransparency,
          ...deprecation,
        }
      : {
          key,
          isSet: true,
          needsTransparency,
          ...deprecation,
          ...splitHex(hex),
        }
  })
}

/**
 * Updates `branch.key`'s stored color to `hex` (8 hex digits: RRGGBBAA,
 * alpha always explicit — the webview's color input carries both together)
 * if the key already exists, or adds it as a new entry if it doesn't. The
 * latter is how editing a leaf the registry knows about but the source
 * never held a value for turns it into a real, persisted customization —
 * `source` itself only ever contains what's actually set, same shape
 * either way.
 */
export function withUpdatedLeafColor(
  source: unknown,
  branch: string,
  key: string,
  hex: string
): unknown {
  const record =
    typeof source === 'object' && source !== null
      ? (source as Record<string, unknown>)
      : {}
  const fullKey = `${branch}.${key}`
  let found = false
  const updatedEntries = Object.entries(record).map(
    ([entryKey, value]): [string, unknown] => {
      if (entryKey !== fullKey) {
        return [entryKey, value]
      }
      found = true
      return [entryKey, `#${hex}`]
    }
  )
  if (!found) {
    updatedEntries.push([fullKey, `#${hex}`])
  }
  return Object.fromEntries(updatedEntries)
}

/**
 * The opposite of adding: drops `branch.key` from `source` entirely,
 * reverting that leaf to unset rather than storing any particular value
 * for it. Removing a key that was never there is a harmless no-op — the
 * filter just keeps everything unchanged.
 */
export function withRemovedLeaf(
  source: unknown,
  branch: string,
  key: string
): unknown {
  const record =
    typeof source === 'object' && source !== null
      ? (source as Record<string, unknown>)
      : {}
  const fullKey = `${branch}.${key}`
  const remainingEntries = Object.entries(record).filter(
    ([entryKey]): boolean => entryKey !== fullKey
  )
  return Object.fromEntries(remainingEntries)
}
