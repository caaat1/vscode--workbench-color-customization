import { DEFAULT_COLOR_VALUE } from '../../../colorData/default.ts'
import type { WebviewMessage } from '../../../webviewMessage.ts'
import type { PageRowValue } from '../value.ts'

export function createPageRowMessage(
  fullKey: string,
  value: PageRowValue
): WebviewMessage | undefined {
  if (value.kind === 'unset') {
    return { command: 'leafRemoved', fullKey }
  }
  if (value.kind === 'default') {
    return { command: 'leafEdited', fullKey, hex: DEFAULT_COLOR_VALUE }
  }
  if (value.kind === 'set') {
    return { command: 'leafEdited', fullKey, hex: value.hex }
  }
  return undefined
}
