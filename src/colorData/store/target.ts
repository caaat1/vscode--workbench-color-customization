import { Uri, workspace } from 'vscode'

import { palettePath } from '@fibber/hwb-workbench/palette'

import { readFileIfPresent } from './file.ts'

type SettingsTarget = Readonly<{
  folder: Readonly<Uri> | undefined
  path: readonly string[]
  uri: Readonly<Uri>
}>

function findSettingsTarget(): SettingsTarget | undefined {
  const { workspaceFile, workspaceFolders } = workspace
  if (workspaceFile?.scheme === 'file') {
    return { folder: undefined, path: ['settings'], uri: workspaceFile }
  }
  const folder = workspaceFolders?.at(0)?.uri
  if (folder === undefined) {
    return undefined
  }
  const uri = Uri.joinPath(folder, '.vscode', 'settings.json')
  return { folder, path: [], uri }
}

async function findPalette(): Promise<string | undefined> {
  const folder = findSettingsTarget()?.folder
  if (folder === undefined) {
    return undefined
  }
  const uri = Uri.joinPath(folder, ...palettePath.split('/'))
  if ((await readFileIfPresent(uri)) === undefined) {
    return undefined
  }
  return palettePath
}

export { findPalette, findSettingsTarget }
export type { SettingsTarget }
