import { env } from 'vscode'

import { parseColorCustomizationsJson } from '../importExport.ts'

const jsonIndent = 2

async function exportColorDataToClipboard(source: unknown): Promise<undefined> {
  await env.clipboard.writeText(JSON.stringify(source, undefined, jsonIndent))
}

async function importColorDataFromClipboard(): Promise<
  Readonly<Record<string, string>>
> {
  return parseColorCustomizationsJson(await env.clipboard.readText())
}

export { exportColorDataToClipboard, importColorDataFromClipboard }
