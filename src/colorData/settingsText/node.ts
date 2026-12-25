import type { NodeType } from 'jsonc-parser'

export type SettingsNode = Readonly<{
  children?: readonly SettingsNode[]
  length: number
  offset: number
  parent?: SettingsNode
  type: NodeType
  value?: unknown
}>
