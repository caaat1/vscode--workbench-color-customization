import { readErrorText } from '../error/text/read.ts'
import { message } from '../message.ts'
import { isRecord } from '../record/is.ts'
import type { UnknownRecord } from '../record.ts'

import { DEFAULT_COLOR_VALUE } from './default.ts'
import { isDefaultColorValue } from './default/is.ts'

const importedHexPattern = /^#[\da-f]{8}$/iv

function parseJson(text: string): Readonly<{ value: unknown }> {
  try {
    return { value: JSON.parse(text) }
  } catch (error) {
    throw new Error(message.error.importNoJson(readErrorText(error)), {
      cause: error,
    })
  }
}

function parseRecord(text: string): UnknownRecord {
  const { value } = parseJson(text)
  if (isRecord(value) && !Array.isArray(value)) {
    return value
  }
  throw new TypeError(message.error.importNoObject)
}

function readColorValue(key: string, value: unknown): string {
  if (typeof value !== 'string') {
    throw new TypeError(message.error.importNoText(key, typeof value))
  }
  if (isDefaultColorValue(value)) {
    return DEFAULT_COLOR_VALUE
  }
  if (importedHexPattern.test(value)) {
    return value
  }
  throw new Error(message.error.importNoColor(key, value))
}

export function parseColorCustomizationsJson(
  text: string
): Readonly<Record<string, string>> {
  return Object.fromEntries(
    Object.entries(parseRecord(text)).map(([key, value]) => [
      key,
      readColorValue(key, value),
    ])
  )
}
