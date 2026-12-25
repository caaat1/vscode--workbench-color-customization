import * as vscode from 'vscode'

import { settingsKey } from '@fibber/hwb-workbench/settings'

import { message } from '../../message.js'
import type { ColorChange, ColorEdit } from '../change.js'
import { listColorEdits } from '../change.js'
import { writeColorEdits } from '../settingsText.js'

import { readFileIfPresent } from './file.js'
import {
  findPalette,
  findSettingsTarget,
  type SettingsTarget,
} from './target.js'

export function loadLiveColorData(): unknown {
  return vscode.workspace
    .getConfiguration('workbench')
    .get('colorCustomizations')
}

const BACKUP_HISTORY_DIR_NAME = '.workbench-color-customization-backup'
const BACKUP_HISTORY_LIMIT = 3
const GENESIS_FILE_PREFIX = 'genesis-'

function getBackupHistoryDirUri(settingsUri: vscode.Uri): vscode.Uri {
  const dirUri = vscode.Uri.joinPath(settingsUri, '..')
  return vscode.Uri.joinPath(dirUri, BACKUP_HISTORY_DIR_NAME)
}

function timestampForFilename(): string {
  return new Date().toISOString().replaceAll(/[.:]/g, '-')
}

async function ensureGenesisBackup(
  historyDirUri: vscode.Uri,
  bytes: Uint8Array
): Promise<void> {
  const entries = await vscode.workspace.fs.readDirectory(historyDirUri)
  const hasGenesis = entries.some(([name]): boolean =>
    name.startsWith(GENESIS_FILE_PREFIX)
  )
  if (hasGenesis) {
    return
  }
  const genesisUri = vscode.Uri.joinPath(
    historyDirUri,
    `${GENESIS_FILE_PREFIX}${timestampForFilename()}.json`
  )
  await vscode.workspace.fs.writeFile(genesisUri, bytes)
}

/**
 * A short rolling history on top of the permanent genesis backup, for
 * recovering from the last few saves rather than only the very first one.
 * Capped at `BACKUP_HISTORY_LIMIT` snapshots — oldest ones are pruned on
 * every write, so this stays a lightweight safety net, not a full undo
 * stack (still a deliberately deferred next step, see CLAUDE.md).
 */
async function writeRollingBackup(
  historyDirUri: vscode.Uri,
  bytes: Uint8Array
): Promise<void> {
  const snapshotUri = vscode.Uri.joinPath(
    historyDirUri,
    `${timestampForFilename()}.json`
  )
  await vscode.workspace.fs.writeFile(snapshotUri, bytes)
  const entries = await vscode.workspace.fs.readDirectory(historyDirUri)
  const rollingNames = entries
    .filter(
      ([name, type]): boolean =>
        type === vscode.FileType.File && !name.startsWith(GENESIS_FILE_PREFIX)
    )
    .map(([name]): string => name)
    .sort()
  const excess = rollingNames.length - BACKUP_HISTORY_LIMIT
  for (const name of rollingNames.slice(0, Math.max(excess, 0))) {
    await vscode.workspace.fs.delete(vscode.Uri.joinPath(historyDirUri, name))
  }
}

async function backUp(
  settingsUri: vscode.Uri,
  bytes: Uint8Array
): Promise<void> {
  const historyDirUri = getBackupHistoryDirUri(settingsUri)
  await vscode.workspace.fs.createDirectory(historyDirUri)
  await ensureGenesisBackup(historyDirUri, bytes)
  await writeRollingBackup(historyDirUri, bytes)
}

function getFileName(uri: vscode.Uri): string {
  return uri.fsPath.split(/[/\\]/).at(-1) ?? uri.fsPath
}

function assertSaved(uri: vscode.Uri): void {
  const isDirty = vscode.workspace.textDocuments.some(
    (document): boolean =>
      document.isDirty && document.uri.toString() === uri.toString()
  )
  if (isDirty) {
    throw new Error(message.error.settingsUnsaved(getFileName(uri)))
  }
}

function writeText(
  { path, uri }: SettingsTarget,
  text: string,
  edits: readonly ColorEdit[]
): string {
  try {
    return writeColorEdits({
      edits,
      path: [...path, settingsKey],
      text,
    })
  } catch (error) {
    throw new Error(message.error.settingsInvalid(getFileName(uri)), {
      cause: error,
    })
  }
}

export async function saveLiveColorData(change: ColorChange): Promise<void> {
  const target = findSettingsTarget()
  if (target === undefined) {
    throw new Error('No workspace settings file to save colors into.')
  }
  const edits = listColorEdits(change)
  if (edits.length === 0) {
    return
  }
  const palette = await findPalette()
  if (palette !== undefined) {
    throw new Error(message.error.paletteSource(palette))
  }
  assertSaved(target.uri)
  const bytes = await readFileIfPresent(target.uri)
  const text = Buffer.from(bytes ?? []).toString('utf8')
  const written = writeText(target, text, edits)
  if (written === text) {
    return
  }
  if (bytes !== undefined) {
    await backUp(target.uri, bytes)
  }
  await vscode.workspace.fs.writeFile(target.uri, Buffer.from(written, 'utf8'))
}
