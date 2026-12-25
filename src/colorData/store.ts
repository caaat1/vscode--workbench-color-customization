import type { ExtensionHost } from '../extension/host.ts'

import type { ColorChange } from './change.ts'
import { getDataSourceMode } from './settings.ts'
import { loadLiveColorData, saveLiveColorData } from './store/live.ts'
import { loadMockColorData, saveMockColorData } from './store/mock.ts'
import { findPalette } from './store/target.ts'

type StoreHost = Pick<ExtensionHost, 'extensionUri'>

async function loadColorData(host: StoreHost): Promise<unknown> {
  if (getDataSourceMode() === 'live') {
    return loadLiveColorData()
  }
  return await loadMockColorData(host)
}

async function saveColorData(
  host: StoreHost,
  change: ColorChange
): Promise<undefined> {
  if (getDataSourceMode() === 'live') {
    await saveLiveColorData(change)
  } else {
    await saveMockColorData(host, change.next)
  }
}

async function findReadOnlyPalette(): Promise<string | undefined> {
  if (getDataSourceMode() === 'live') {
    return await findPalette()
  }
  return undefined
}

export { findReadOnlyPalette, loadColorData, saveColorData }
