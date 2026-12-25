import type { CommitMode } from '../../../colorData/commit/mode.ts'
import { message } from '../../../message.ts'

export function describeCommitMode(
  commitMode: CommitMode,
  immediateDebounceMs: number
): string {
  const {
    page: { commitMode: text },
  } = message
  if (commitMode === 'onBlurOrEnter') {
    return text.onBlurOrEnter
  }
  if (immediateDebounceMs > 0) {
    return text.immediateSettled(immediateDebounceMs)
  }
  return text.immediate
}
