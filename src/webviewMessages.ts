export interface BranchClickedMessage {
  command: 'branchClicked'
  branch: string
}

export interface BackClickedMessage {
  command: 'backClicked'
}

export interface LeafEditedMessage {
  command: 'leafEdited'
  branch: string
  key: string
  rgb: string
}

export interface LeafRemovedMessage {
  command: 'leafRemoved'
  branch: string
  key: string
}

export type WebviewMessage =
  | BranchClickedMessage
  | BackClickedMessage
  | LeafEditedMessage
  | LeafRemovedMessage

export function isWebviewMessage(value: unknown): value is WebviewMessage {
  if (typeof value !== 'object' || value === null || !('command' in value)) {
    return false
  }
  if (value.command === 'backClicked') {
    return true
  }
  if (value.command === 'branchClicked') {
    return 'branch' in value && typeof value.branch === 'string'
  }
  if (value.command === 'leafEdited') {
    return (
      'branch' in value &&
      typeof value.branch === 'string' &&
      'key' in value &&
      typeof value.key === 'string' &&
      'rgb' in value &&
      typeof value.rgb === 'string'
    )
  }
  if (value.command === 'leafRemoved') {
    return (
      'branch' in value &&
      typeof value.branch === 'string' &&
      'key' in value &&
      typeof value.key === 'string'
    )
  }
  return false
}
