import type { RegistryEntry } from '@fibber/hwb-workbench/registry'

import { DEFAULT_COLOR_VALUE } from '../default.ts'
import { splitHex } from '../hex.ts'
import type { LeafColor } from '../leaf.ts'

type LeafValue = Pick<LeafColor, 'alpha' | 'isDefault' | 'isSet' | 'rgb'>

type LeafMeta = Pick<
  LeafColor,
  | 'defaultAlpha'
  | 'deprecationMessage'
  | 'description'
  | 'isNonStandard'
  | 'requiresTransparency'
>

type LeafSource = Readonly<{
  entry: Readonly<RegistryEntry> | undefined
  fullKey: string
  key: string
  value: string | undefined
}>

function readValue(value: string | undefined): LeafValue {
  if (value === undefined) {
    return { alpha: '', isDefault: false, isSet: false, rgb: '' }
  }
  if (value === DEFAULT_COLOR_VALUE) {
    return { alpha: '', isDefault: true, isSet: true, rgb: '' }
  }
  return { isDefault: false, isSet: true, ...splitHex(value) }
}

function readMeta(entry: Readonly<RegistryEntry> | undefined): LeafMeta {
  if (entry === undefined) {
    return { isNonStandard: true, requiresTransparency: false }
  }
  const { defaultAlpha, deprecationMessage, description } = entry
  return {
    isNonStandard: false,
    requiresTransparency: entry.requiresTransparency,
    ...(defaultAlpha !== undefined && { defaultAlpha }),
    ...(deprecationMessage !== undefined && { deprecationMessage }),
    ...(description !== undefined && { description }),
  }
}

export function createLeaf({
  entry,
  fullKey,
  key,
  value,
}: LeafSource): LeafColor {
  return { fullKey, key, ...readValue(value), ...readMeta(entry) }
}
