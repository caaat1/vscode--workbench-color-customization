import type { Registry } from '@fibber/hwb-workbench/registry'

import type { CommitMode } from '../colorData/commit/mode.ts'

export type ColorEditorOption = Readonly<{
  commitMode: CommitMode
  cspSource: string
  immediateDebounceMs: number
  isReadOnly: boolean
  logoSource: string
  registry: Registry
  scriptSource: string
  source: unknown
  styleSource: readonly string[]
  warning: string | undefined
}>
