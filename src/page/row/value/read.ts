import { DEFAULT_COLOR_VALUE } from '../../../colorData/default.ts'
import { parsePageColor } from '../../color/parse.ts'
import type { PageRowValue } from '../value.ts'

export function readPageRowValue(
  text: string,
  fallbackAlpha: string
): PageRowValue {
  if (text === '') {
    return { kind: 'unset' }
  }
  if (text.trim().toLowerCase() === DEFAULT_COLOR_VALUE) {
    return { kind: 'default' }
  }
  const hex = parsePageColor(text, fallbackAlpha)
  if (hex === undefined) {
    return { kind: 'invalid' }
  }
  return { hex, kind: 'set' }
}
