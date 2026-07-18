import { splitHex } from './hex.js'
import type { ColorRegistry } from './registry.js'

export interface LeafColor {
  key: string
  rgb: string
  alpha: string
  isSet: boolean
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
  registryLeafKeys: string[] = []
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
  const allKeys = new Set([...setValues.keys(), ...registryLeafKeys])
  return [...allKeys].sort().map((key): LeafColor => {
    const hex = setValues.get(key)
    return hex === undefined
      ? { key, rgb: '', alpha: '', isSet: false }
      : { key, isSet: true, ...splitHex(hex) }
  })
}

export function withUpdatedLeafRgb(
  source: unknown,
  branch: string,
  key: string,
  rgb: string
): unknown {
  if (typeof source !== 'object' || source === null) {
    return source
  }
  const record = source as Record<string, unknown>
  const fullKey = `${branch}.${key}`
  const updatedEntries = Object.entries(record).map(
    ([entryKey, hex]): [string, unknown] => {
      if (entryKey !== fullKey || typeof hex !== 'string') {
        return [entryKey, hex]
      }
      const { alpha } = splitHex(hex)
      return [entryKey, `#${rgb}${alpha}`]
    }
  )
  return Object.fromEntries(updatedEntries)
}
