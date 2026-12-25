import * as vscode from 'vscode'

import { palettePath } from '@fibber/hwb-workbench/palette'

import { readFileIfPresent } from './file.js'

const SETTINGS_FILE_SEGMENTS = ['.vscode', 'settings.json']
const WORKSPACE_FILE_PATH = ['settings']

export interface SettingsTarget {
  readonly folder: vscode.Uri | undefined
  readonly path: readonly string[]
  readonly uri: vscode.Uri
}

export function findSettingsTarget(): SettingsTarget | undefined {
  const workspaceFile = vscode.workspace.workspaceFile
  if (workspaceFile?.scheme === 'file') {
    return { folder: undefined, path: WORKSPACE_FILE_PATH, uri: workspaceFile }
  }
  const folder = vscode.workspace.workspaceFolders?.[0]?.uri
  return folder === undefined
    ? undefined
    : {
        folder,
        path: [],
        uri: vscode.Uri.joinPath(folder, ...SETTINGS_FILE_SEGMENTS),
      }
}

export async function findPalette(): Promise<string | undefined> {
  const folder = findSettingsTarget()?.folder
  if (folder === undefined) {
    return undefined
  }
  const palette = await readFileIfPresent(
    vscode.Uri.joinPath(folder, ...palettePath.split('/'))
  )
  return palette === undefined ? undefined : palettePath
}
