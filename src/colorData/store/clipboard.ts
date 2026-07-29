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
 * The clipboard must hold the `colorCustomizations` object itself (what
 * `exportColorDataToClipboard` above produces) — see
 * `parseColorCustomizationsJson`'s own doc comment for what happens if a
 * whole `settings.json` is pasted instead.
 */
export async function importColorDataFromClipboard(): Promise<
  Record<string, string>
> {
  const text = await vscode.env.clipboard.readText()
  return parseColorCustomizationsJson(text)
}
