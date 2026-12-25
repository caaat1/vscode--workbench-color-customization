import {
  type Registry,
  type RegistryEntry,
  writeRegistryId,
} from '@fibber/hwb-workbench/registry'

import { readRecord } from '../record/read.ts'
import type { UnknownRecord } from '../record.ts'
import { compareText } from '../text/compare.ts'

import { readBranchHint } from './branch/hint/read.ts'
import { DEFAULT_COLOR_VALUE } from './default.ts'
import { createLeaf } from './leaf/create.ts'
import type { TierBranch, TierContents } from './tier.ts'

type KnownColor = Readonly<{
  entry: ReadonlyMap<string, Readonly<RegistryEntry>>
  value: ReadonlyMap<string, string>
}>

function readEntryMap(registry: Registry): KnownColor['entry'] {
  return new Map(
    registry.flatMap(([group, entryList]) =>
      entryList.map((entry) => [
        writeRegistryId({ group, name: entry.name }),
        entry,
      ])
    )
  )
}

function readValueMap(source: unknown): KnownColor['value'] {
  return new Map(
    Object.entries(readRecord(source)).filter(
      (pair): pair is [string, string] => typeof pair.at(1) === 'string'
    )
  )
}

function createBranch(
  path: readonly string[],
  { hasNonStandard, isSet }: Pick<TierBranch, 'hasNonStandard' | 'isSet'>
): TierBranch {
  const hint = readBranchHint(path.join('.'))
  return {
    hasNonStandard,
    isSet,
    segment: path.at(-1) ?? '',
    ...(hint !== undefined && { hint }),
  }
}

function getTierContents(
  source: unknown,
  registry: Registry,
  path: readonly string[]
): TierContents {
  const prefix = path.map((segment) => `${segment}.`).join('')
  const known = { entry: readEntryMap(registry), value: readValueMap(source) }
  const keyList = [...new Set([...known.entry.keys(), ...known.value.keys()])]
    .filter((fullKey) => fullKey.startsWith(prefix))
    .map((fullKey) => fullKey.slice(prefix.length))
    .toSorted(compareText)
  const nested = Map.groupBy(
    keyList.filter((key) => key.includes('.')),
    (key) => key.slice(0, key.indexOf('.'))
  )
  return {
    branchList: [...nested]
      .toSorted(([left], [right]) => compareText(left, right))
      .map(([segment, inner]) =>
        createBranch([...path, segment], {
          hasNonStandard: inner.some((key) => !known.entry.has(prefix + key)),
          isSet: inner.some((key) => known.value.has(prefix + key)),
        })
      ),
    leafList: keyList
      .filter((key) => !key.includes('.'))
      .map((key) =>
        createLeaf({
          entry: known.entry.get(prefix + key),
          fullKey: prefix + key,
          key,
          value: known.value.get(prefix + key),
        })
      ),
  }
}

function writeColorValue(hex: string): string {
  if (hex === DEFAULT_COLOR_VALUE) {
    return DEFAULT_COLOR_VALUE
  }
  return `#${hex}`
}

function withUpdatedLeafColor(
  source: unknown,
  fullKey: string,
  hex: string
): UnknownRecord {
  return { ...readRecord(source), [fullKey]: writeColorValue(hex) }
}

function withRemovedLeaf(source: unknown, fullKey: string): UnknownRecord {
  return Object.fromEntries(
    Object.entries(readRecord(source)).filter(([key]) => key !== fullKey)
  )
}

export { getTierContents, withRemovedLeaf, withUpdatedLeafColor }
