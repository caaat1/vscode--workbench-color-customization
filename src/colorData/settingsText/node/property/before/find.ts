import { compareText } from '../../../../../text/compare.ts'
import type { SettingsNode } from '../../../node.ts'

export function findPropertyNodeBefore(
  node: SettingsNode,
  key: string
): SettingsNode | undefined {
  return node.children?.findLast(({ children: part }) => {
    const name = part?.at(0)?.value
    return typeof name === 'string' && compareText(name, key) < 0
  })
}
