import { type Uri, workspace } from 'vscode'

import { settingsKey } from '@fibber/hwb-workbench/settings'

import { message } from '../../message.ts'
import type { UnknownRecord } from '../../record.ts'
import { isRecord } from '../../record/is.ts'
import { type ColorChange, type ColorEdit, listColorEdits } from '../change.ts'
import { writeColorEdits } from '../settingsText.ts'

import { writeBackup } from './backup/write.ts'
import { readFileIfPresent } from './file.ts'
import {
  type SettingsTarget,
  findPalette,
  findSettingsTarget,
} from './target.ts'

function loadLiveColorData(): UnknownRecord | undefined {
  const value = workspace
    .getConfiguration('workbench')
    .get('colorCustomizations')
  if (isRecord(value)) {
    return value
  }
  return undefined
}

function readFileName({ fsPath }: Readonly<Uri>): string {
  return fsPath.split(/[\/\\]/v).at(-1) ?? fsPath
}

function assertSaved(uri: Readonly<Uri>): undefined {
  const isUnsaved = workspace.textDocuments.some(
    (document) => document.isDirty && document.uri.toString() === uri.toString()
  )
  if (isUnsaved) {
    throw new Error(message.error.settingsUnsaved(readFileName(uri)))
  }
}

async function assertNoPalette(): Promise<undefined> {
  const palette = await findPalette()
  if (palette !== undefined) {
    throw new Error(message.error.paletteSource(palette))
  }
}

function writeText(
  { path, uri }: SettingsTarget,
  text: string,
  edits: readonly ColorEdit[]
): string {
  try {
    return writeColorEdits({ edits, path: [...path, settingsKey], text })
  } catch (error) {
    throw new Error(message.error.settingsInvalid(readFileName(uri)), {
      cause: error,
    })
  }
}

async function saveEdits(
  target: SettingsTarget,
  edits: readonly ColorEdit[]
): Promise<undefined> {
  const byte = await readFileIfPresent(target.uri)
  const text = Buffer.from(byte ?? []).toString('utf8')
  const written = writeText(target, text, edits)
  if (written === text) {
    return
  }
  if (byte !== undefined) {
    await writeBackup(target.uri)
  }
  await workspace.fs.writeFile(target.uri, Buffer.from(written, 'utf8'))
}

async function saveLiveColorData(change: ColorChange): Promise<undefined> {
  const target = findSettingsTarget()
  if (target === undefined) {
    throw new Error(message.error.settingsMissing)
  }
  const edits = listColorEdits(change)
  if (edits.length === 0) {
    return
  }

  await assertNoPalette()
  assertSaved(target.uri)
  await saveEdits(target, edits)
}

export { loadLiveColorData, saveLiveColorData }
