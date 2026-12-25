import { registry } from '@fibber/hwb-workbench/registry'

import {
  getColorCustomizationsScope,
  getCommitMode,
  getDataSourceMode,
  getImmediateDebounceMs,
} from '../../colorData/settings.ts'
import { message } from '../../message.ts'
import type { ColorBranchesContent } from '../content.ts'

function readWarning(palette: string | undefined): string | undefined {
  if (palette !== undefined) {
    return message.warning.paletteReadOnly(palette)
  }
  if (
    getDataSourceMode() === 'live' &&
    getColorCustomizationsScope() === 'userOnly'
  ) {
    return message.warning.userOnly
  }
  return undefined
}

export function readColorBranchesContent(
  source: unknown,
  palette: string | undefined
): ColorBranchesContent {
  return {
    commitMode: getCommitMode(),
    immediateDebounceMs: getImmediateDebounceMs(),
    isReadOnly: palette !== undefined,
    registry,
    source,
    warning: readWarning(palette),
  }
}
