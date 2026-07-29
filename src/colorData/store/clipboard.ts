import * as vscode from 'vscode'

import { parseColorCustomizationsJson } from '../importExport.js'

const JSON_INDENT = 2

/**
 * Unlike `saveLiveColorData`/`saveMockColorData`, this never goes through
 * `getDataSourceMode()` — Export always serializes whatever's currently
 * loaded (mock or live alike) straight to the clipboard, since the point is
 * a portable copy of *this* session's data, not a write to either backend.
 */
export async function exportColorDataToClipboard(
  source: unknown
): Promise<void> {
  await vscode.env.clipboard.writeText(
    JSON.stringify(source, undefined, JSON_INDENT)
  )
}

/**
 * Reads and validates the clipboard's contents but does not itself call
 * `saveColorData` — the caller decides what to do with the result, same as
 * `loadLiveColorData`/`loadMockColorData` only ever fetch, never persist.
 */
export async function importColorDataFromClipboard(): Promise<
  Record<string, string>
> {
  const text = await vscode.env.clipboard.readText()
  return parseColorCustomizationsJson(text)
}
