import type { UnknownRecord } from '../record.ts'

import { isRecord } from './is.ts'

export function readRecord(value: unknown): UnknownRecord {
  if (isRecord(value)) {
    return value
  }
  return {}
}
