import { workspace } from 'vscode'

import type { CommitMode } from './commit/mode.ts'

type DataSourceMode = 'live' | 'mock'
type ColorCustomizationsScope = 'unset' | 'userOnly' | 'workspace'

const defaultImmediateDebounceMs = 300
const section = 'workbench-color-customization'

function getDataSourceMode(): DataSourceMode {
  if (workspace.getConfiguration(section).get('dataSource') === 'live') {
    return 'live'
  }
  return 'mock'
}

function getCommitMode(): CommitMode {
  const value = workspace.getConfiguration(section).get('commitMode')
  if (value === 'onBlurOrEnter') {
    return value
  }
  return 'immediate'
}

function getImmediateDebounceMs(): number {
  const value = workspace.getConfiguration(section).get('immediateDebounceMs')
  if (typeof value === 'number' && value >= 0) {
    return value
  }
  return defaultImmediateDebounceMs
}

function getColorCustomizationsScope(): ColorCustomizationsScope {
  const inspected = workspace
    .getConfiguration('workbench')
    .inspect('colorCustomizations')
  if (
    inspected?.workspaceValue !== undefined ||
    inspected?.workspaceFolderValue !== undefined
  ) {
    return 'workspace'
  }
  if (inspected?.globalValue === undefined) {
    return 'unset'
  }
  return 'userOnly'
}

export {
  getColorCustomizationsScope,
  getCommitMode,
  getDataSourceMode,
  getImmediateDebounceMs,
}
export type { ColorCustomizationsScope, DataSourceMode }
