import { FileType, Uri, workspace } from 'vscode'

import { compareText } from '../../../text/compare.ts'

const folderName = '.workbench-color-customization-backup'
const rollingLimit = 3
const genesisPrefix = 'genesis-'

function writeTimestamp(): string {
  const now = new Date()
  return now.toISOString().replaceAll(/[.:]/gv, '-')
}

async function copyTo(
  source: Readonly<Uri>,
  target: Readonly<Uri>
): Promise<undefined> {
  await workspace.fs.copy(source, target, { overwrite: true })
}

async function writeGenesis(
  settingsUri: Readonly<Uri>,
  folder: Readonly<Uri>
): Promise<undefined> {
  const entry = await workspace.fs.readDirectory(folder)
  if (entry.every(([name]) => !name.startsWith(genesisPrefix))) {
    await copyTo(
      settingsUri,
      Uri.joinPath(folder, `${genesisPrefix}${writeTimestamp()}.json`)
    )
  }
}

async function removeExcess(folder: Readonly<Uri>): Promise<undefined> {
  const entry = await workspace.fs.readDirectory(folder)
  const rolling = entry
    .filter(
      ([name, type]) =>
        type === FileType.File && !name.startsWith(genesisPrefix)
    )
    .map(([name]) => name)
    .toSorted(compareText)
  await Promise.all(
    rolling.slice(0, -rollingLimit).map(async (name) => {
      await workspace.fs.delete(Uri.joinPath(folder, name))
    })
  )
}

export async function writeBackup(
  settingsUri: Readonly<Uri>
): Promise<undefined> {
  const folder = Uri.joinPath(settingsUri, '..', folderName)
  await workspace.fs.createDirectory(folder)
  await writeGenesis(settingsUri, folder)
  await copyTo(settingsUri, Uri.joinPath(folder, `${writeTimestamp()}.json`))
  await removeExcess(folder)
}
