import { type ParseError, parseTree } from 'jsonc-parser'

import { message } from '../../../message.ts'
import type { SettingsNode } from '../node.ts'

export function parseSettingsNode(text: string): SettingsNode {
  const error: ParseError[] = []
  const root = parseTree(text, error, { allowTrailingComma: true })
  if (root?.type === 'object' && error.length === 0) {
    return root
  }
  throw new SyntaxError(message.error.settingsNoObject)
}
