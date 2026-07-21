import { splitHex } from './hex.js'
import type { ColorRegistry, LeafMeta } from './registry.js'

export interface LeafColor {
  key: string
  rgb: string
  alpha: string
  isSet: boolean
  needsTransparency: boolean
  defaultAlpha?: string
  description?: string
  deprecationMessage?: string
}

export interface BranchSummary {
  branch: string
  isSet: boolean
}

// A handful of VS Code's own color IDs have no branch at all (contrastBorder,
// focusBorder, foreground, ...) — grouped under this reserved pseudo-branch
// rather than each becoming its own one-leaf top-level branch. "(base)" can't
// collide with a real branch name (none contain parentheses) and sorts
// first, ahead of every real branch.
export const BASE_BRANCH = '(base)'

function branchOf(key: string): string {
  const dotIndex = key.indexOf('.')
  return dotIndex === -1 ? BASE_BRANCH : key.slice(0, dotIndex)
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
  const isBaseBranch = branch === BASE_BRANCH
  const prefix = `${branch}.`
  const setValues = new Map(
    Object.entries(record)
      .filter(
        (pair): pair is [string, string] =>
          typeof pair[1] === 'string' &&
          (isBaseBranch ? !pair[0].includes('.') : pair[0].startsWith(prefix))
      )
      .map(([key, hex]): [string, string] => [
        isBaseBranch ? key : key.slice(prefix.length),
        hex,
      ])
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
    // optional field directly — spread each in only when it's really there.
    const defaultAlpha =
      meta?.defaultAlpha === undefined
        ? {}
        : { defaultAlpha: meta.defaultAlpha }
    const description =
      meta?.description === undefined ? {} : { description: meta.description }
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
          ...defaultAlpha,
          ...description,
          ...deprecation,
        }
      : {
          key,
          isSet: true,
          needsTransparency,
          ...defaultAlpha,
          ...description,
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
  const fullKey = branch === BASE_BRANCH ? key : `${branch}.${key}`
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
  const fullKey = branch === BASE_BRANCH ? key : `${branch}.${key}`
  const remainingEntries = Object.entries(record).filter(
    ([entryKey]): boolean => entryKey !== fullKey
  )
  return Object.fromEntries(remainingEntries)
}
