import type { UnknownRecord } from '../record.ts'

export function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && Boolean(value)
}
