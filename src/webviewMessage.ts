interface LeafEditedMessage {
  command: 'leafEdited'
  fullKey: string
  hex: string
}

interface LeafRemovedMessage {
  command: 'leafRemoved'
  fullKey: string
}

interface AboutRequestedMessage {
  command: 'aboutRequested'
}

interface SettingsRequestedMessage {
  command: 'settingsRequested'
}

interface HelpRequestedMessage {
  command: 'helpRequested'
}

interface ImportRequestedMessage {
  command: 'importRequested'
}

interface ExportRequestedMessage {
  command: 'exportRequested'
}

export type WebviewMessage =
  | LeafEditedMessage
  | LeafRemovedMessage
  | AboutRequestedMessage
  | SettingsRequestedMessage
  | HelpRequestedMessage
  | ImportRequestedMessage
  | ExportRequestedMessage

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
  return (
    value.command === 'aboutRequested' ||
    value.command === 'settingsRequested' ||
    value.command === 'helpRequested' ||
    value.command === 'importRequested' ||
    value.command === 'exportRequested'
  )
}
