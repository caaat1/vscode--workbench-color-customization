import type * as vscode from 'vscode'

import type { ColorChange } from './change.js'
import { getDataSourceMode } from './settings.js'
import { loadLiveColorData, saveLiveColorData } from './store/live.js'
import { loadMockColorData, saveMockColorData } from './store/mock.js'
import { findPalette } from './store/target.js'

/**
 * Real `workbench.colorCustomizations` is a flat object keyed by
 * `"<branch>.<leaf>"` (e.g. `"statusBar.background"`) — the sample file
 * mirrors that shape exactly, so branches/leaves below are derived by
 * splitting each key on its first `.` regardless of which source loaded it.
 */
export async function loadColorData(
  context: vscode.ExtensionContext
): Promise<unknown> {
  return getDataSourceMode() === 'live'
    ? loadLiveColorData()
    : await loadMockColorData(context)
}

export async function saveColorData(
  context: vscode.ExtensionContext,
  change: ColorChange
): Promise<void> {
  if (getDataSourceMode() === 'live') {
    await saveLiveColorData(change)
  } else {
    await saveMockColorData(context, change.next)
  }
}

export async function findReadOnlyPalette(): Promise<string | undefined> {
  return getDataSourceMode() === 'live' ? await findPalette() : undefined
}
