import { isRecord } from './record/is.ts'

type LeafEditedMessage = Readonly<{
  command: 'leafEdited'
  fullKey: string
  hex: string
}>

type LeafRemovedMessage = Readonly<{
  command: 'leafRemoved'
  fullKey: string
}>

type AboutRequestedMessage = Readonly<{
  command: 'aboutRequested'
}>

type SettingsRequestedMessage = Readonly<{
  command: 'settingsRequested'
}>

type HelpRequestedMessage = Readonly<{
  command: 'helpRequested'
}>

type ImportRequestedMessage = Readonly<{
  command: 'importRequested'
}>

type ExportRequestedMessage = Readonly<{
  command: 'exportRequested'
}>

export type WebviewMessage =
  | AboutRequestedMessage
  | ExportRequestedMessage
  | HelpRequestedMessage
  | ImportRequestedMessage
  | LeafEditedMessage
  | LeafRemovedMessage
  | SettingsRequestedMessage

export function isWebviewMessage(value: unknown): value is WebviewMessage {
  if (!isRecord(value)) {
    return false
  }
  const { command, fullKey, hex } = value
  if (command === 'leafEdited') {
    return typeof fullKey === 'string' && typeof hex === 'string'
  }
  if (command === 'leafRemoved') {
    return typeof fullKey === 'string'
  }
  if (typeof command !== 'string') {
    return false
  }
  return [
    'aboutRequested',
    'exportRequested',
    'helpRequested',
    'importRequested',
    'settingsRequested',
  ].includes(command)
}
