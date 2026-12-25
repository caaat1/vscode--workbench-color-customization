import type { CommitMode } from '../../colorData/commit/mode.ts'
import { requirePageElement } from '../element/require.ts'
import type { PageOption } from '../option.ts'

function readCommitMode(text: string | undefined): CommitMode {
  if (text === 'onBlurOrEnter') {
    return text
  }
  return 'immediate'
}

export function readPageOption(): PageOption {
  const { dataset } = requirePageElement('#color-editor', HTMLElement)
  return {
    commitMode: readCommitMode(dataset['commitMode']),
    immediateDebounceMs: Number(dataset['immediateDebounceMs']),
    isReadOnly: dataset['readOnly'] === 'true',
  }
}
