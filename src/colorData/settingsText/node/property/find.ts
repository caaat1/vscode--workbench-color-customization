import type { SettingsNode } from '../../node.ts'

export function findPropertyNode(
  node: SettingsNode | undefined,
  key: string
): SettingsNode | undefined {
  return node?.children?.find(
    ({ children: part, type }) =>
      type === 'property' && part?.at(0)?.value === key
  )
}
