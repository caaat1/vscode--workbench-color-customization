import type { PageTreeState } from '../state.ts'

export function readPageTreeState(
  branch: readonly Readonly<{ isOpen: boolean }>[]
): PageTreeState {
  const { length: openCount } = branch.filter(({ isOpen }) => isOpen)
  if (openCount === 0) {
    return 'collapsed'
  }
  if (openCount === branch.length) {
    return 'expanded'
  }
  return 'partial'
}
