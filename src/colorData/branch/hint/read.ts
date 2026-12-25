import { message } from '../../../message.ts'

export function readBranchHint(id: string): string | undefined {
  if (id === 'walkThrough') {
    return message.branchHint.walkThrough
  }
  if (id === 'walkthrough') {
    return message.branchHint.walkthrough
  }
  return undefined
}
