export interface LeafEditedMessage {
  command: 'leafEdited'
  fullKey: string
  hex: string
}

export interface LeafRemovedMessage {
  command: 'leafRemoved'
  fullKey: string
}

export type WebviewMessage = LeafEditedMessage | LeafRemovedMessage

export function isWebviewMessage(value: unknown): value is WebviewMessage {
  if (typeof value !== 'object' || value === null || !('command' in value)) {
    return false
  }
  if (value.command === 'leafEdited') {
    return (
      'fullKey' in value &&
      typeof value.fullKey === 'string' &&
      'hex' in value &&
      typeof value.hex === 'string'
    )
  }
  if (value.command === 'leafRemoved') {
    return 'fullKey' in value && typeof value.fullKey === 'string'
  }
  return false
}
