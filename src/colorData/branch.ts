import { BRANCH_HINT } from './branchHint.js'
import { splitHex } from './hex.js'
import type { ColorRegistry, LeafMeta } from './registry.js'

export interface LeafColor {
  key: string
  fullKey: string
  rgb: string
  alpha: string
  isSet: boolean
  isDefault: boolean
  needsTransparency: boolean
  isNonStandard: boolean
  defaultAlpha?: string
  description?: string
  deprecationMessage?: string
}

// VS Code's own workbench-colors JSON schema offers this exact literal as a
// oneOf alternative to a real hex value for every single colorCustomizations
// property (confirmed directly in the bundled workbench.desktop.main.js —
// ColorRegistry.registerColor's schema-building code, and the runtime
// ColorThemeData.overwriteCustomColors/getColor pair both special-case this
// precise string) — not this project's own invention. Storing it explicitly
// means "use the theme's own resolution for this token," which is *not*
// quite the same as the key being absent entirely: an absent key still
// checks whether the active theme itself defines this color before falling
// back to the registry's generic per-kind default, whereas this literal
// skips straight to that generic default regardless of what the active
// theme says. Case must be exact lowercase — VS Code's runtime check is a
// strict `===`, not case-insensitive.
export const DEFAULT_COLOR_VALUE = 'default'

// Case-insensitive on input (matches the webview's own leaf.js normalization,
// and a hand-pasted import) — DEFAULT_COLOR_VALUE itself stays exact-lowercase
// for what's actually written, per VS Code's own strict runtime check.
export const DEFAULT_VALUE_PATTERN = /^default$/i

export interface TierBranch {
  segment: string
  isSet: boolean
  hasNonStandard: boolean
  hint?: string
}

export interface TierContents {
  branches: TierBranch[]
  leaves: LeafColor[]
}

// A handful of VS Code's own color IDs have no branch at all (contrastBorder,
// focusBorder, foreground, ...) — the registry file groups these under this
// reserved key rather than each getting its own one-leaf top-level branch.
// It's purely a detail of how color/registry.json is laid out on disk:
// at runtime it's just the special case of the general rule below (a key
// with zero dots terminates immediately, so it's a leaf right at path []),
// so nothing outside this file needs to know the sentinel exists.
const BASE_BRANCH = '(base)'

function registryFullKeys(registry: ColorRegistry): Map<string, LeafMeta> {
  const map = new Map<string, LeafMeta>()
  for (const [branch, leaves] of Object.entries(registry)) {
    for (const leaf of leaves) {
      const fullKey =
        branch === BASE_BRANCH ? leaf.name : `${branch}.${leaf.name}`
      map.set(fullKey, leaf)
    }
  }
  return map
}

function sourceFullKeys(source: unknown): Map<string, string> {
  const record =
    typeof source === 'object' && source !== null
      ? (source as Record<string, unknown>)
      : {}
  const map = new Map<string, string>()
  for (const [key, value] of Object.entries(record)) {
    if (typeof value === 'string') {
      map.set(key, value)
    }
  }
  return map
}

/**
 * The single navigation primitive: given how far `path` has already drilled
 * in (`[]` at the root), partitions every key known either from `source` or
 * `registry` and sharing that path as a prefix into two buckets — a key that
 * terminates exactly at this depth becomes a real editable leaf right here
 * (the same treatment `(base)` properties always got at the root, now
 * general to any depth); a key with more segments beyond this point groups
 * by its next segment into a branch button leading one tier deeper.
 *
 * A key `source` actually has a value for but `registry` has never heard of
 * is still picked up and rendered (never silently dropped) — the only way
 * a settings-editing tool can also manage properties it doesn't recognize,
 * e.g. a color contributed by some other installed extension, or a real
 * VS Code color newer than this registry's own last mining pass. Flagged
 * via `isNonStandard`/`hasNonStandard` rather than hidden, and bubbled up
 * to every ancestor branch the same way `isSet` already is.
 */
export function getTierContents(
  source: unknown,
  registry: ColorRegistry,
  path: string[]
): TierContents {
  const prefix = path.length === 0 ? '' : `${path.join('.')}.`
  const meta = registryFullKeys(registry)
  const values = sourceFullKeys(source)
  const allKeys = new Set([...meta.keys(), ...values.keys()])
  const relevantKeys = [...allKeys].filter((key): boolean =>
    key.startsWith(prefix)
  )

  const branchIsSet = new Map<string, boolean>()
  const branchHasNonStandard = new Map<string, boolean>()
  const leafKeys: string[] = []
  for (const fullKey of relevantKeys) {
    const rest = fullKey.slice(prefix.length)
    const dotIndex = rest.indexOf('.')
    if (dotIndex === -1) {
      leafKeys.push(fullKey)
      continue
    }
    const segment = rest.slice(0, dotIndex)
    const isSet = values.has(fullKey) || (branchIsSet.get(segment) ?? false)
    branchIsSet.set(segment, isSet)
    // A key the registry has never heard of can only have gotten this far
    // via `values` (an actual set customization) — never synthesized out of
    // thin air — so this bubbles the same way `isSet` does: true for this
    // segment the moment any descendant key, at any depth, isn't in `meta`.
    const hasNonStandard =
      !meta.has(fullKey) || (branchHasNonStandard.get(segment) ?? false)
    branchHasNonStandard.set(segment, hasNonStandard)
  }

  const branches = [...branchIsSet.entries()]
    .sort(([a], [b]): number => (a < b ? -1 : a > b ? 1 : 0))
    .map(([segment, isSet]): TierBranch => {
      // Keyed by full path, not bare segment, so a hint never bleeds onto
      // an unrelated branch elsewhere in the tree sharing the same last
      // segment at a different depth — see branchHint.ts.
      const hint = BRANCH_HINT[[...path, segment].join('.')]
      return {
        segment,
        isSet,
        hasNonStandard: branchHasNonStandard.get(segment) ?? false,
        ...(hint === undefined ? {} : { hint }),
      }
    })

  const leaves = leafKeys.sort().map((fullKey): LeafColor => {
    const key = fullKey.slice(prefix.length)
    const hex = values.get(fullKey)
    const leafMeta = meta.get(fullKey)
    const needsTransparency = leafMeta?.needsTransparency ?? false
    const isNonStandard = leafMeta === undefined
    // exactOptionalPropertyTypes forbids assigning `undefined` to an
    // optional field directly — spread each in only when it's really there.
    const defaultAlpha =
      leafMeta?.defaultAlpha === undefined
        ? {}
        : { defaultAlpha: leafMeta.defaultAlpha }
    const description =
      leafMeta?.description === undefined
        ? {}
        : { description: leafMeta.description }
    const deprecation =
      leafMeta?.deprecationMessage === undefined
        ? {}
        : { deprecationMessage: leafMeta.deprecationMessage }
    if (hex === undefined) {
      return {
        key,
        fullKey,
        rgb: '',
        alpha: '',
        isSet: false,
        isDefault: false,
        needsTransparency,
        isNonStandard,
        ...defaultAlpha,
        ...description,
        ...deprecation,
      }
    }
    if (hex === DEFAULT_COLOR_VALUE) {
      return {
        key,
        fullKey,
        rgb: '',
        alpha: '',
        isSet: true,
        isDefault: true,
        needsTransparency,
        isNonStandard,
        ...defaultAlpha,
        ...description,
        ...deprecation,
      }
    }
    return {
      key,
      fullKey,
      isSet: true,
      isDefault: false,
      needsTransparency,
      isNonStandard,
      ...defaultAlpha,
      ...description,
      ...deprecation,
      ...splitHex(hex),
    }
  })

  return { branches, leaves }
}

/**
 * Updates `fullKey`'s stored color to `hex` (8 hex digits: RRGGBBAA, alpha
 * always explicit — the webview's color input carries both together) if
 * the key already exists, or adds it as a new entry if it doesn't. The
 * latter is how editing a leaf the registry knows about but the source
 * never held a value for turns it into a real, persisted customization —
 * `source` itself only ever contains what's actually set, same shape
 * either way. `hex` may also be the literal `DEFAULT_COLOR_VALUE` sentinel
 * (already validated by the caller) — that one writes through unprefixed,
 * exactly as VS Code's own schema expects it, rather than as `#default`.
 */
export function withUpdatedLeafColor(
  source: unknown,
  fullKey: string,
  hex: string
): unknown {
  const record =
    typeof source === 'object' && source !== null
      ? (source as Record<string, unknown>)
      : {}
  const value = hex === DEFAULT_COLOR_VALUE ? DEFAULT_COLOR_VALUE : `#${hex}`
  let found = false
  const updatedEntries = Object.entries(record).map(
    ([entryKey, existing]): [string, unknown] => {
      if (entryKey !== fullKey) {
        return [entryKey, existing]
      }
      found = true
      return [entryKey, value]
    }
  )
  if (!found) {
    updatedEntries.push([fullKey, value])
  }
  return Object.fromEntries(updatedEntries)
}

/**
 * The opposite of adding: drops `fullKey` from `source` entirely, reverting
 * that leaf to unset rather than storing any particular value for it.
 * Removing a key that was never there is a harmless no-op — the filter
 * just keeps everything unchanged.
 */
export function withRemovedLeaf(source: unknown, fullKey: string): unknown {
  const record =
    typeof source === 'object' && source !== null
      ? (source as Record<string, unknown>)
      : {}
  const remainingEntries = Object.entries(record).filter(
    ([entryKey]): boolean => entryKey !== fullKey
  )
  return Object.fromEntries(remainingEntries)
}
