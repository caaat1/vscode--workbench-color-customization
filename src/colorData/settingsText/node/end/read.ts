import type { SettingsNode } from '../../node.ts'

export function readNodeEnd({ length, offset }: SettingsNode): number {
  return offset + length
}
